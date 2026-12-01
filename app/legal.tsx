import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/hooks/useTheme';
import { useT } from '@/i18n';
import { type as ty } from '@/theme/typography';
import { radius, spacing } from '@/theme/tokens';
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from '@/data/legal';
import { TopAppBar } from '@/components/TopAppBar';

type Block =
  | { kind: 'h1' | 'h2' | 'meta' | 'bullet' | 'paragraph'; text: string }
  | { kind: 'spacer' };

function parseLegalBlocks(source: string): Block[] {
  const lines = source.trim().split(/\r?\n/);
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
      paragraph = [];
    }
  };

  for (const line of lines) {
    const value = line.trim();
    if (!value) {
      flushParagraph();
      if (blocks[blocks.length - 1]?.kind !== 'spacer') blocks.push({ kind: 'spacer' });
      continue;
    }
    if (value.startsWith('## ')) {
      flushParagraph();
      blocks.push({ kind: 'h2', text: value.slice(3) });
    } else if (value.startsWith('# ')) {
      flushParagraph();
      blocks.push({ kind: 'h1', text: value.slice(2) });
    } else if (value.startsWith('_') && value.endsWith('_')) {
      flushParagraph();
      blocks.push({ kind: 'meta', text: value.slice(1, -1) });
    } else if (value.startsWith('- ')) {
      flushParagraph();
      blocks.push({ kind: 'bullet', text: value.slice(2) });
    } else if (blocks[blocks.length - 1]?.kind === 'bullet' && /^\s+\S/.test(line)) {
      const prev = blocks[blocks.length - 1] as { kind: 'bullet'; text: string };
      prev.text += ` ${value}`;
    } else {
      paragraph.push(value);
    }
  }
  flushParagraph();
  return blocks;
}

/**
 * Minimal Markdown renderer for our own controlled legal copy (headings, bold,
 * list items, paragraphs). Not a general-purpose parser — just what legal.ts uses.
 */
function Markdown({ source }: { source: string }) {
  const t = useTheme();
  const blocks = parseLegalBlocks(source);
  return (
    <View>
      {blocks.map((block, i) => {
        const key = `${i}`;
        if (block.kind === 'h2') {
          return (
            <Text
              key={key}
              accessibilityRole="header"
              style={{ ...ty.bodyLargeStrong, color: t.ink, marginTop: spacing.xl, marginBottom: spacing.sm }}
            >
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'h1') {
          return (
            <Text key={key} accessibilityRole="header" style={{ ...ty.title, color: t.ink, marginBottom: spacing.sm }}>
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'meta') {
          return (
            <Text key={key} style={{ ...ty.captionRegular, color: t.inkFaint, marginBottom: spacing.md }}>
              {block.text}
            </Text>
          );
        }
        if (block.kind === 'bullet') {
          return (
            <View key={key} style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: 6 }}>
              <Text style={{ ...ty.secondary, color: t.gold }}>•</Text>
              <Text style={{ ...ty.secondaryComfortable, color: t.ink, flex: 1 }}>
                {renderInline(block.text)}
              </Text>
            </View>
          );
        }
        if (block.kind === 'spacer') return <View key={key} style={{ height: spacing.sm }} />;
        return (
          <Text key={key} style={{ ...ty.secondaryComfortable, color: t.ink, marginBottom: 6 }}>
            {renderInline(block.text)}
          </Text>
        );
      })}
    </View>
  );

  function renderInline(text: string) {
    // bold **...**
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((p, i) =>
      p.startsWith('**') && p.endsWith('**') ? (
        <Text key={i} style={ty.label}>
          {p.slice(2, -2)}
        </Text>
      ) : (
        <Text key={i}>{p}</Text>
      ),
    );
  }
}

export default function Legal() {
  const t = useTheme();
  const { t: tr, locale } = useT();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const source = (doc === 'terms' ? TERMS_OF_SERVICE : PRIVACY_POLICY).replace(/^# .+\n/, '');

  return (
    <Screen>
      <TopAppBar title={doc === 'terms' ? tr('profile.terms') : tr('profile.privacy')} />
      {locale !== 'en' ? (
        // The binding legal text is English; say so in the reader's language.
        <Text
          style={{
            ...ty.captionRegular,
            color: t.inkSoft,
            backgroundColor: t.surface,
            borderRadius: radius.inner,
            padding: spacing.md,
            marginTop: spacing.md,
          }}
        >
          {tr('legal.englishOnly')}
        </Text>
      ) : null}
      <Markdown source={source} />
    </Screen>
  );
}
