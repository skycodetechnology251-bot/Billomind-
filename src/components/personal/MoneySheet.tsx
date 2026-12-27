import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MoneyEntry } from '@/components/MoneyEntry';
import { IconButton, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Lists = { categories: string[]; income_categories: string[]; methods: Record<string, string> };

/** "Money in" / "Money out", as a sheet from the bottom. */
export function MoneySheet({ kind, onClose, onSaved }: { kind: 'income' | 'expense' | null; onClose: () => void; onSaved: () => void }) {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const lists = useApi<Lists>(kind ? '/mobile/expenses' : null);
  return (
    <Modal visible={!!kind} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ maxHeight: '88%', backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: insets.bottom + 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 4 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: kind === 'income' ? colors.good : colors.cta, marginRight: 8 }} />
            <T size={19} weight="800" style={{ flex: 1 }}>{kind === 'income' ? 'Money in' : 'Money out'}</T>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4 }}>
            {lists.data && kind ? (
              <MoneyEntry key={kind} kind={kind} income bare categories={lists.data.categories} incomeCategories={lists.data.income_categories} methods={lists.data.methods}
                onSaved={() => { onSaved(); onClose(); }} />
            ) : <T muted>Loading…</T>}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
