import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { SearchBox, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { font } from '@/lib/fonts';

export type Option = { value: string; label: string; hint?: string | null };

/** A dropdown: shows the chosen option; tapping opens the list (searchable when long). */
export function Select({ label, value, options, onChange, placeholder = 'Choose…' }: {
  label: string; value: string | null; options: Option[]; onChange: (v: string) => void; placeholder?: string;
}) {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const chosen = options.find((o) => o.value === value);
  const shown = useMemo(() => options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase())), [options, q]);
  return (
    <View style={{ marginBottom: 12 }}>
      <T size={13} weight="600" style={{ marginBottom: 6 }}>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${chosen?.label ?? placeholder}`} onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, minHeight: 48, backgroundColor: colors.surface }}>
        <T style={{ flex: 1 }} color={chosen ? colors.text : colors.placeholder}>{chosen?.label ?? placeholder}</T>
        <Icon name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <View style={{ maxHeight: '75%', backgroundColor: colors.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: insets.bottom + 16 }}>
          <T size={17} weight="800" style={{ marginBottom: 8 }}>{label}</T>
          {options.length > 8 ? <SearchBox value={q} onChangeText={setQ} placeholder="Search" label={`Search ${label}`} /> : null}
          <FlatList data={shown} keyExtractor={(o) => o.value} keyboardShouldPersistTaps="handled" renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => { onChange(item.value); setOpen(false); setQ(''); }}
              style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T style={font(item.value === value ? '700' : '400')} color={item.value === value ? colors.brandText : colors.text}>{item.label}</T>
                {item.hint ? <T size={12} muted>{item.hint}</T> : null}
              </View>
              {item.value === value ? <Icon name="checkmark" size={20} color={colors.brandText} /> : null}
            </Pressable>
          )} />
        </View>
      </Modal>
    </View>
  );
}
