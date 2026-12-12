import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { usePrayers } from '@/data/prayers';
import { usePlans } from '@/data/plans';
import { prayerDuration } from '@/lib/prayerTiming';
import { prayerArt } from '@/assets/registry';
import { singleParam } from '@/lib/routeValidation';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/Screen';
import { PillButton } from '@/components/PillButton';
import { ArtSlot } from '@/components/ArtSlot';
import { useTheme } from '@/hooks/useTheme';
import { useArtwork } from '@/hooks/useArtwork';
import { type as ty } from '@/theme/typography';
import { art, interaction, radius, spacing } from '@/theme/tokens';
import {
  loadPlans,
  openSubscriptionManagement,
  purchase,
  restore,
  type PlanId,
  type PurchaseCatalog,
  type PurchasePlan,
} from '@/services/purchases';
import { useT } from '@/i18n';
import {
  resolvePaywallContext,
  offerTarget,
  type BenefitId,
} from '@/services/paywallContext.logic';
import { isShortLayout } from '@/lib/adaptiveLayout';
import { addDays } from '@/lib/dates';
import { SUPPORT_EMAIL } from '@/services/support';
import { useEntitlementStore } from '@/state/useEntitlementStore';

const supportEmail = SUPPORT_EMAIL;

export default function Paywall() {
  const t = useTheme();
  const artwork = useArtwork();
  const dawn = artwork.scheme === 'dawn';
  const { t: tr, locale } = useT();
  const { height, fontScale } = useWindowDimensions();
  const short = isShortLayout(height, fontScale);
  const { from, item, day } = useLocalSearchParams<{
    from?: string | string[];
    item?: string | string[];
    day?: string | string[];
  }>();
  const target = offerTarget({ from, item, day }, usePrayers(), usePlans());
  const preview = target?.kind === 'prayer'
    ? target.content.script[0]
    : target?.content.tagline;
  const targetLabel = target?.kind === 'prayer'
    ? `${target.content.title} · ${prayerDuration(target.content.script)}`
    : target?.content.title;
  const paywallContext = resolvePaywallContext(from);
  const benefitStrings: Record<BenefitId, string> = {
    1: tr('paywall.b1'),
    2: tr('paywall.b2'),
    3: tr('paywall.b3'),
    4: tr('paywall.b4'),
  };
  const BENEFITS = paywallContext.benefits.slice(0, target ? 2 : 4).map((id) => benefitStrings[id]);
  const PLAN_TITLE: Record<PlanId, string> = {
    annual: tr('paywall.yearly'),
    monthly: tr('paywall.monthly'),
    lifetime: tr('paywall.lifetime'),
  };
  const PLAN_PERIOD: Record<PlanId, string> = {
    annual: tr('paywall.perYear'),
    monthly: tr('paywall.perMonth'),
    lifetime: tr('paywall.once'),
  };
  const [selected, setSelected] = useState<PlanId>('annual');
  const [catalog, setCatalog] = useState<PurchaseCatalog | null>(null);
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [pending, setPending] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<'idle' | 'busy' | 'found' | 'missing'>('idle');
  const isPlus = useEntitlementStore((s) => s.isPlus);
  const processing = busy || pending || restoreStatus === 'busy';
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const loadCatalog = () => {
    Promise.race<PurchaseCatalog>([
      loadPlans(),
      new Promise((resolve) => setTimeout(() => resolve({ status: 'unavailable', plans: [], mock: false }), 15000)),
    ])
      .catch((): PurchaseCatalog => ({ status: 'unavailable', plans: [], mock: false }))
      .then((next) => {
        if (!mounted.current) return;
        setCatalog(next);
        if (next.status === 'ready' && next.plans.length) {
          setSelected((current) =>
            next.plans.some((p) => p.id === current) ? current : next.plans[0].id,
          );
        }
      });
  };

  const refreshCatalog = () => {
    setCatalog(null);
    loadCatalog();
  };

  useEffect(loadCatalog, []);

  const plans = catalog?.status === 'ready' ? catalog.plans : [];
  const selectedPlan = plans.find((p) => p.id === selected);
  const subcopy = (plan: PurchasePlan) => {
    if (plan.id === 'annual') {
      const trialCopy = plan.trialEligible
        ? plan.trialDays === 7
          ? tr('paywall.trialCta')
          : tr('paywall.trialCtaGeneric')
        : null;
      const monthly = plan.monthlyPrice ? `${plan.monthlyPrice}${tr('paywall.perMonth')}` : '';
      return [monthly, trialCopy].filter(Boolean).join(' · ');
    }
    return plan.id === 'monthly' ? tr('paywall.monthlySub') : tr('paywall.lifetimeSub');
  };

  const buy = async () => {
    if (!selectedPlan || processing || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setPending(false);
    try {
      const result = await purchase(selectedPlan);
      if (!mounted.current) return;
      if (result.status === 'purchased') setThanks(true);
      else if (result.status === 'pending') setPending(true);
      else if (result.status === 'failed') {
        Alert.alert(tr('paywall.purchaseFailTitle'), tr('paywall.purchaseFailBody'));
      } else if (result.status === 'unavailable') {
        setCatalog({ status: 'unavailable', plans: [], mock: false });
      }
    } catch {
      Alert.alert(tr('paywall.purchaseFailTitle'), tr('paywall.purchaseFailBody'));
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const close = () => {
    // Old onboarding links have no underlying content to return to.
    if (singleParam(from) === 'onboarding') {
      router.replace('/(tabs)/today');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  };

  const restorePurchase = async () => {
    if (processing || inFlight.current) return;
    inFlight.current = true;
    setRestoreStatus('busy');
    try {
      const restored = await restore();
      if (!mounted.current) return;
      setRestoreStatus(restored ? 'found' : 'missing');
      if (restored) setThanks(true);
      else if (catalog?.status === 'unavailable') {
        Alert.alert(tr('paywall.restoreMissingTitle'), tr('paywall.restoreMissing'));
      }
    } catch {
      if (!mounted.current) return;
      setRestoreStatus('idle');
      Alert.alert(tr('paywall.restoreErrorTitle'), tr('paywall.restoreErrorBody'));
    } finally {
      inFlight.current = false;
    }
  };

  const contactSupport = async () => {
    if (!supportEmail) return;
    const url = `mailto:${supportEmail}?subject=${encodeURIComponent(tr('paywall.supportSubject'))}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(tr('paywall.supportErrorTitle'), tr('paywall.supportErrorBody'));
    }
  };

  const openUnlocked = () => {
    if (target && isPlus) router.replace(target.route);
    else close();
  };

  if (thanks && isPlus) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center' }}>
        <ArtSlot
          id="A9-thanks-sharing"
          height={180}
          fit="contain"
          style={{ width: 180, alignSelf: 'center', marginBottom: spacing.xl }}
        />
        <Text style={[ty.title, { color: t.ink, textAlign: 'center' }]}>
          {tr('profile.plusActive')}
        </Text>
        <Text style={[ty.body, { color: t.inkSoft, marginTop: spacing.md, textAlign: 'center' }]}>
          {targetLabel ?? tr('profile.plusSub')}
        </Text>
        <PillButton
          label={target?.kind === 'prayer' ? tr('today.play') : tr('paywall.continue')}
          onPress={openUnlocked}
          style={{ marginTop: spacing.xxl }}
        />
      </Screen>
    );
  }

  // Subscribers reaching the paywall (deep link, stale screen) see their status
  // and subscription management instead of a second purchase button.
  if (isPlus) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center' }}>
        <ArtSlot
          id="A9-thanks-sharing"
          height={160}
          fit="contain"
          style={{ width: 160, alignSelf: 'center', marginBottom: spacing.xl }}
        />
        <Text accessibilityRole="header" style={[ty.title, { color: t.ink, textAlign: 'center' }]}>
          {tr('profile.plusActive')}
        </Text>
        <Text style={[ty.body, { color: t.inkSoft, marginTop: spacing.md, textAlign: 'center' }]}>
          {targetLabel ?? tr('profile.plusSub')}
        </Text>
        {target ? (
          <PillButton
            label={target.kind === 'prayer' ? tr('today.play') : tr('paywall.continue')}
            onPress={openUnlocked}
            style={{ marginTop: spacing.lg }}
          />
        ) : null}
        <PillButton
          label={tr('profile.manageSubscription')}
          onPress={() => {
            openSubscriptionManagement().catch(() =>
              Alert.alert(tr('profile.manageSubscriptionErrorTitle'), tr('profile.manageSubscriptionErrorBody')),
            );
          }}
          variant="secondary"
          style={{ marginTop: spacing.xxl }}
        />
        <PillButton label={tr('a11y.close')} onPress={close} variant="ghost" style={{ marginTop: spacing.sm }} />
      </Screen>
    );
  }

  if (!catalog) {
    return (
      <Screen scroll={false} style={{ alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
        <PillButton label={tr('a11y.close')} onPress={close} variant="ghost" />
        <ActivityIndicator color={t.gold} />
        <Text accessibilityRole="alert" style={[ty.secondary, { color: t.inkSoft, textAlign: 'center' }]}>
          {tr('paywall.processing')}
        </Text>
      </Screen>
    );
  }

  if (catalog.status === 'unavailable') {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center' }}>
        <Text style={[ty.title, { color: t.ink, textAlign: 'center' }]}>
          {tr('error.title')}
        </Text>
        <Text style={[ty.body, { color: t.inkSoft, textAlign: 'center', marginTop: spacing.md }]}>
          {tr('paywall.restoreErrorBody')}
        </Text>
        <PillButton label={tr('paywall.retry')} onPress={refreshCatalog} disabled={processing} style={{ marginTop: spacing.xl }} />
        <PillButton
          label={tr('paywall.restore')}
          onPress={restorePurchase}
          busy={restoreStatus === 'busy'}
          disabled={processing}
          variant="secondary"
          style={{ marginTop: spacing.md }}
        />
        <PillButton label={tr('a11y.close')} onPress={close} variant="ghost" style={{ marginTop: spacing.sm }} />
      </Screen>
    );
  }

  return (
    <Screen style={{ maxWidth: 580, paddingTop: spacing.sm, paddingHorizontal: spacing.lg }}>
      <Pressable
        onPress={close}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={tr('a11y.close')}
        style={({ pressed }) => ({
          alignSelf: 'flex-end',
          width: 48,
          height: 48,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? interaction.pressedOpacity : 1,
        })}
      >
        <Ionicons name="close" size={26} color={t.inkFaint} />
      </Pressable>

      {/* Hero: sunrise-through-arch artwork with scrim + copy */}
      <View style={{ borderRadius: radius.hero, overflow: 'hidden', marginBottom: spacing.md }}>
        <ArtSlot
          id={target?.kind === 'prayer' ? prayerArt(target.content.id) : target?.content.art ?? paywallContext.hero}
          radius={radius.hero}
          scrim="readable"
          style={{ minHeight: short ? 180 : 260 }}
        >
          <LinearGradient
            colors={dawn
              ? ['rgba(14,18,32,0.37)', 'rgba(14,18,32,0.78)']
              : ['rgba(14,18,32,0.37)', 'rgba(14,18,32,0.86)']}
            style={{ position: 'absolute', width: '100%', height: '100%' }}
          />
          <View style={{ flex: 1, justifyContent: 'flex-end', padding: spacing.xl }}>
            {target ? (
              <Text style={{ ...ty.labelMedium, color: t.onArtworkMuted, marginBottom: spacing.sm }}>
                Selaora Plus
              </Text>
            ) : null}
            <Text accessibilityRole="header" style={{ ...(short ? ty.titleSmall : ty.title), color: t.onArtwork }}>
              {targetLabel ?? tr(paywallContext.titleKey)}
            </Text>
            {preview ? (
              <Text style={{ ...ty.editorialCompact, color: t.onArtwork, marginTop: spacing.sm }}>{preview}</Text>
            ) : null}
            <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
              {BENEFITS.map((b) => (
                <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Ionicons name="checkmark-circle" size={16} color={art.highlight} />
                  <Text style={{ ...ty.labelRegular, color: t.onArtworkMuted, flex: 1 }}>{b}</Text>
                </View>
              ))}
            </View>
          </View>
        </ArtSlot>
      </View>

      <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
        {plans.map((p) => {
          const active = selected === p.id;
          const detail = subcopy(p);
          const price = `${p.price} ${PLAN_PERIOD[p.id]}`;
          return (
            <Pressable
              key={p.id}
              onPress={() => setSelected(p.id)}
              accessibilityRole="radio"
              disabled={processing}
              accessibilityState={{ checked: active, disabled: processing }}
              accessibilityLabel={[PLAN_TITLE[p.id], price, detail].filter(Boolean).join(', ')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: active ? t.goldSoft : t.surface,
                borderWidth: active ? 2 : 1,
                borderColor: active ? t.gold : t.border,
                borderRadius: radius.inner,
                padding: active ? spacing.md - 1 : spacing.md,
                gap: spacing.md,
                minHeight: 68,
                opacity: pressed ? interaction.pressedOpacity : 1,
              })}
            >
              <Ionicons
                name={active ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={active ? t.gold : t.inkFaint}
              />
              <View style={{ flex: 1, gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: spacing.sm }}>
                  <Text style={{ ...ty.bodyStrong, color: t.ink }}>{PLAN_TITLE[p.id]}</Text>
                  <Text style={{ ...ty.bodyCompactStrong, color: t.ink, fontVariant: ['tabular-nums'] }}>
                    {p.price}
                    <Text style={{ ...ty.captionRegular, color: t.inkSoft }}>
                      {' '}{PLAN_PERIOD[p.id]}
                    </Text>
                  </Text>
                </View>
                {detail ? (
                  <Text style={{ ...ty.captionRegular, color: active ? t.ink : t.inkSoft }}>{detail}</Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <PillButton
        label={
          pending
            ? tr('paywall.pendingTitle')
            : busy
            ? tr('paywall.processing')
            : selectedPlan?.trialEligible
              ? selectedPlan.trialDays === 7
                ? tr('paywall.trialCta')
                : tr('paywall.trialCtaGeneric')
              : tr('paywall.continue')
        }
        onPress={buy}
        busy={busy}
        disabled={processing || !selectedPlan}
        style={{ marginTop: spacing.xl }}
      />

      {pending ? (
        <View
          accessibilityRole="alert"
          style={{
            marginTop: spacing.md,
            padding: spacing.lg,
            borderRadius: radius.inner,
            backgroundColor: t.goldSoft,
          }}
        >
          <Text style={{ ...ty.secondaryStrong, color: t.ink, textAlign: 'center' }}>
            {tr('paywall.pendingTitle')}
          </Text>
          <Text style={{ ...ty.captionComfortableRegular, color: t.inkSoft, textAlign: 'center', marginTop: spacing.xs }}>
            {tr('paywall.pendingBody')}
          </Text>
        </View>
      ) : null}

      {selectedPlan?.trialEligible && selectedPlan.trialDays ? (
        <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
          <Text style={{ ...ty.captionComfortable, color: t.ink, textAlign: 'center' }}>
            {tr('paywall.trialEnds')}{' '}
            {new Intl.DateTimeFormat(locale, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(addDays(new Date(), selectedPlan.trialDays))}
            . {selectedPlan.price} {PLAN_PERIOD[selectedPlan.id]}.
          </Text>
          <Text style={{ ...ty.labelSmallComfortable, color: t.inkSoft, textAlign: 'center' }}>
            {tr('paywall.reassure')}
          </Text>
        </View>
      ) : null}

      {restoreStatus !== 'missing' ? (
        <Pressable
          onPress={restorePurchase}
          disabled={processing}
          accessibilityRole="button"
          accessibilityState={{ busy: restoreStatus === 'busy', disabled: processing }}
          accessibilityLabel={tr('paywall.restore')}
          style={({ pressed }) => ({
            marginTop: spacing.lg,
            minHeight: 48,
            justifyContent: 'center',
            opacity: processing ? interaction.disabledOpacity : pressed ? interaction.pressedOpacity : 1,
          })}
        >
          <Text style={{ ...ty.labelRegular, color: t.blue, textAlign: 'center' }}>
            {restoreStatus === 'busy' ? tr('paywall.restoring') : tr('paywall.restore')}
          </Text>
        </Pressable>
      ) : null}
      {restoreStatus === 'missing' ? (
        <View
          accessibilityRole="alert"
          style={{
            marginTop: spacing.lg,
            padding: spacing.lg,
            borderRadius: radius.inner,
            backgroundColor: t.surfaceAlt,
          }}
        >
          <Text style={{ ...ty.secondaryStrong, color: t.ink }}>
            {tr('paywall.restoreMissingTitle')}
          </Text>
          <Text
            style={{
              ...ty.captionComfortableRegular,
              color: t.inkSoft,
              marginTop: spacing.xs,
            }}
          >
            {tr('paywall.restoreMissing')}
          </Text>
          <Pressable
            onPress={restorePurchase}
            disabled={processing}
            accessibilityRole="button"
            accessibilityLabel={tr('paywall.retry')}
            style={({ pressed }) => ({
              minHeight: 48,
              justifyContent: 'center',
              marginTop: spacing.sm,
              opacity: pressed ? interaction.pressedOpacity : 1,
            })}
          >
            <Text style={{ ...ty.labelMedium, color: t.blue }}>
              {tr('paywall.retry')}
            </Text>
          </Pressable>
          {supportEmail ? (
            <Pressable
              onPress={contactSupport}
              accessibilityRole="button"
              accessibilityLabel={tr('paywall.contactSupport')}
              style={({ pressed }) => ({
                minHeight: 48,
                justifyContent: 'center',
                opacity: pressed ? interaction.pressedOpacity : 1,
              })}
            >
              <Text style={{ ...ty.labelMedium, color: t.blue }}>
                {tr('paywall.contactSupport')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <Text
        style={{
          ...ty.labelSmallRegular,
          color: t.inkFaint,
          textAlign: 'center',
          marginTop: spacing.md,
        }}
      >
        {selectedPlan?.id === 'lifetime' ? tr('paywall.lifetimeSub') : tr('paywall.legalPrefix')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.lg, marginTop: 6 }}>
        <Pressable
          onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })}
          accessibilityRole="link"
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={{ ...ty.caption, color: t.blue }}>
            {tr('paywall.termsLink')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })}
          accessibilityRole="link"
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={{ ...ty.caption, color: t.blue }}>
            {tr('paywall.privacyLink')}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
