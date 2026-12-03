import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ErrorBanner, Field } from '../../components/ui';
import { colors, radii, spacing } from '../../config/theme';
import { useAuth } from '../../contexts/AuthContext';
import {
  confirmEmail,
  extractErrorMessage,
  requestEmailConfirmation,
} from '../../services/authService';
import { hapticError, hapticSuccess } from '../../utils/haptics';

export default function ConfirmEmailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const [email, setEmail] = useState(route.params?.email || user?.email || '');
  const [code, setCode] = useState(route.params?.devCode || '');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(
    route.params?.message || 'Saisissez le code reçu par e-mail.'
  );

  const onSubmit = async () => {
    setError(null);
    if (!email.trim() || !code.trim()) {
      setError('E-mail et code sont requis.');
      return;
    }
    setLoading(true);
    try {
      const data = await confirmEmail(email.trim(), code.trim());
      if (data.user && updateUser) updateUser(data.user);
      hapticSuccess();
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.navigate('Tabs');
    } catch (e) {
      hapticError();
      setError(extractErrorMessage(e, 'Confirmation impossible'));
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Indiquez votre e-mail.');
      return;
    }
    setResending(true);
    try {
      const data = await requestEmailConfirmation(email.trim());
      hapticSuccess();
      const msg = data.message || 'Code renvoyé si le compte n’est pas encore confirmé.';
      setInfo(data.dev_code ? `${msg}\n\nCode (dev) : ${data.dev_code}` : msg);
      if (data.dev_code) setCode(data.dev_code);
    } catch (e) {
      hapticError();
      setError(extractErrorMessage(e, 'Renvoi impossible'));
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Image source={require('../../../assets/logo.png')} style={styles.logo} />
            <Text style={styles.brand}>Confirmez votre e-mail</Text>
            <Text style={styles.subtitle}>
              Un code à 6 chiffres vous a été envoyé. Après confirmation, vous recevrez un message de
              bienvenue.
            </Text>
          </View>

          <View style={styles.form}>
            <ErrorBanner message={error} />
            {info ? <Text style={styles.info}>{info}</Text> : null}

            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
            />
            <Field
              label="Code"
              value={code}
              onChangeText={(v) => setCode(String(v).replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              placeholder="000000"
            />

            <Button title="Confirmer" onPress={onSubmit} loading={loading} style={styles.submitBtn} />
            <Button
              title="Renvoyer le code"
              variant="secondary"
              onPress={onResend}
              loading={resending}
            />
            <Pressable
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs'))}
              style={styles.link}
            >
              <Text style={styles.linkText}>Plus tard</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg },
  header: { alignItems: 'center', marginBottom: spacing.lg },
  logo: { width: 64, height: 64, marginBottom: spacing.md },
  brand: { fontSize: 22, fontWeight: '700', color: colors.text },
  subtitle: { marginTop: spacing.sm, textAlign: 'center', color: colors.textMuted, fontSize: 14 },
  form: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: { color: colors.success || '#047857', marginBottom: spacing.md, fontSize: 13 },
  submitBtn: { marginTop: spacing.sm, marginBottom: spacing.sm },
  link: { alignItems: 'center', paddingVertical: spacing.sm },
  linkText: { color: colors.primary, fontWeight: '600' },
});
