import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useArtwork } from '@/hooks/useArtwork';
import { ArtSlot } from '@/components/ArtSlot';
import { type as ty } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { getBible } from '@/data/bibleFull';
import { useT } from '@/i18n';
import { useScriptureLocale } from '@/i18n/scripture';
import { TopAppBar } from '@/components/TopAppBar';
import {
  filterIncludesBook,
  newTestamentStart,
  searchSnippet,
  testamentLabels,
  type ScriptureFilter,
} from '@/lib/scriptureNavigation';
import {
  getScriptureSearchIndex,
  searchScriptureIndex,
  type ScriptureSearchHit,
  type ScriptureSearchIndex,
} from '@/lib/scriptureSearch';
import { minimumQueryLength } from '@/lib/search';
import { ScriptureGate } from '@/components/ScriptureGate';

const MAX = 300;

export default function Search() {
  return <ScriptureGate><SearchContent /></ScriptureGate>;
}

function SearchContent() {
  const t = useTheme();
  const artwork = useArtwork();
  const { t: tr } = useT();
  const scriptureLocale = useScriptureLocale();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [q, setQ] = useState(''); // debounced
  const [filter, setFilter] = useState<ScriptureFilter>('all');
  const bible = useMemo(() => getBible(scriptureLocale), [scriptureLocale]);
  const [indexAttempt, setIndexAttempt] = useState(0);
  // Keyed by the request so a result for a previous edition/attempt is ignored.
  const indexKey = `${scriptureLocale}:${indexAttempt}`;
  const [indexResult, setIndexResult] = useState<
    { key: string; index: ScriptureSearchIndex | null; error: boolean } | null
  >(null);
  const current = indexResult?.key === indexKey ? indexResult : null;
  const index = current?.index ?? null;
  const indexError = current?.error ?? false;
  const testamentStart = newTestamentStart(bible.map((book) => book.code));
  const [oldTestament, newTestament] = testamentLabels(scriptureLocale);

  useEffect(() => {
    const id = setTimeout(() => setQ(query.trim()), 220);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let active = true;
    getScriptureSearchIndex(bible, scriptureLocale).then((next) => {
      if (active) setIndexResult({ key: indexKey, index: next, error: false });
    }).catch(() => {
      if (active) setIndexResult({ key: indexKey, index: null, error: true });
    });
    return () => { active = false; };
  }, [bible, indexKey, scriptureLocale]);

  const hits = useMemo<ScriptureSearchHit[]>(() => index
    ? searchScriptureIndex(index, q, {
        max: MAX,
        includesBook: (book) => filterIncludesBook(filter, book, testamentStart),
      })
    : [], [filter, index, q, testamentStart]);

  // CJK queries are meaningful from one character; others need two.
  const queryReady = q.length >= minimumQueryLength(q);

  const snippet = (h: ScriptureSearchHit) => {
    return searchSnippet(h.text, h.at, h.length);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + spacing.md }}>
      <View style={{ paddingHorizontal: spacing.xl }}>
        <TopAppBar title={tr('read.search')} />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: t.surface,
            borderWidth: 1,
            borderColor: t.border,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.lg,
            height: 48,
          }}
        >
          <Ionicons name="search" size={18} color={t.inkFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={tr('read.searchPlaceholder')}
            placeholderTextColor={t.inkFaint}
            autoFocus
            returnKeyType="search"
            accessibilityLabel={tr('read.searchScripture')}
            style={{ flex: 1, ...ty.bodyCompact, color: t.ink, paddingVertical: 0 }}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={tr('a11y.close')}
              style={({ pressed }) => ({
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: -spacing.md,
                backgroundColor: pressed ? t.surfaceAlt : 'transparent',
              })}
            >
              <Ionicons name="close-circle" size={18} color={t.inkFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // ScrollView defaults to flexGrow/flexShrink 1, which made this chip row
        // compete with the results list for height and squash the search field.
        style={{ marginTop: spacing.md, flexGrow: 0, flexShrink: 0 }}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl, alignItems: 'center' }}
      >
        {([
          ['all', tr('pray.showAll')],
          ['old', oldTestament],
          ['new', newTestament],
          ...bible.map((book, index) => [`book:${index}`, book.name]),
        ] as [ScriptureFilter, string][]).map(([value, label]) => {
          const active = filter === value;
          return (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: active ? t.gold : t.surface, borderWidth: 1, borderColor: active ? t.gold : t.border }}
            >
              <Text style={[ty.label, { color: active ? t.onGold : t.inkSoft }]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {queryReady && index ? (
        <Text
          style={{
            ...ty.caption,
            color: t.inkSoft,
            paddingHorizontal: spacing.xl,
            marginTop: spacing.lg,
          }}
        >
          {hits.length >= MAX ? `${MAX} ${tr('read.results')} · ${tr('read.pickBook')}` : `${hits.length} ${tr('read.results')}`}
        </Text>
      ) : null}

      <FlatList
        data={hits}
        keyExtractor={(h) => `${h.book}|${h.chapter}|${h.verse}`}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.xl,
          maxWidth: 840,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: spacing.xxxl, paddingHorizontal: spacing.xl }}>
            {!index && !indexError ? <ActivityIndicator color={t.gold} /> : (
              <Ionicons name={queryReady ? 'search-outline' : 'book-outline'} size={40} color={t.inkFaint} />
            )}
            {index || indexError ? (
              <Text
                style={{
                  ...ty.editorialCompact,
                  color: t.inkSoft,
                  textAlign: 'center',
                  marginTop: spacing.lg,
                  maxWidth: 280,
                }}
              >
                {indexError ? tr('error.title') : queryReady ? tr('read.searchEmpty') : tr('read.searchPrompt')}
              </Text>
            ) : null}
            {indexError ? (
              <Pressable
                onPress={() => setIndexAttempt((attempt) => attempt + 1)}
                accessibilityRole="button"
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xl, marginTop: spacing.md }}
              >
                <Text style={{ ...ty.label, color: t.blue }}>{tr('error.retry')}</Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const s = snippet(item);
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/read',
                  params: {
                    b: bible[item.book].code,
                    c: item.chapter,
                    v: bible[item.book].chapters[item.chapter][item.verse][0],
                  },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={item.ref}
              style={({ pressed }) => ({
                backgroundColor: t.surface,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: t.border,
                overflow: 'hidden',
                marginBottom: spacing.md,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <ArtSlot id="A18-ritual-reading" scrim="readable" radius={radius.card} style={{ width: '100%' }}>
                <View style={{ padding: spacing.lg, minHeight: 88 }}>
                  <Text style={{ ...ty.captionStrong, color: t.gold, marginBottom: spacing.xs }}>
                    {item.ref}
                  </Text>
                  <Text style={{ ...ty.editorialSecondary, color: artwork.foreground.primary }} numberOfLines={2}>
                    {s.pre}
                    <Text style={{ ...ty.labelSmallBold, color: t.gold }}>{s.match}</Text>
                    {s.post}
                  </Text>
                </View>
              </ArtSlot>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
