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
  confirmPhone,
  extractErrorMessage,
  requestEmailConfirmation,
  requestPhoneVerification,
} from '../../services/authService';
import { hapticError, hapticSuccess } from '../../utils/haptics';

const EMAIL_HINT = 'Saisissez le code reçu par e-mail.';
const SMS_HINT = 'Recevez un code à 6 chiffres par SMS sur votre téléphone.';

const onlyDigits = (v) => String(v).replace(/\D/g, '').slice(0, 6);

export default function ConfirmEmailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const initialMode = route.params?.mode === 'sms' ? 'sms' : 'email';
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState(route.params?.email || user?.email || '');
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [code, setCode] = useState(initialMode === 'email' ? route.params?.devCode || '' : '');
  const [smsSent, setSmsSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(
    initialMode === 'email' ? route.params?.message || EMAIL_HINT : SMS_HINT
  );

  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs'));

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setCode('');
    setError(null);
    setInfo(next === 'email' ? EMAIL_HINT : SMS_HINT);
  };

  const onSubmitEmail = async () => {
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
      close();
    } catch (e) {
      hapticError();
      setError(extractErrorMessage(e, 'Confirmation impossible'));
    } finally {
      setLoading(false);
    }
  };

  const onResendEmail = async () => {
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

  const onSendSms = async () => {
    setError(null);
    if (!telephone.trim()) {
      setError('Indiquez votre numéro de téléphone.');
      return;
    }
    setResending(true);
    try {
      const data = await requestPhoneVerification(telephone.trim());
      if (data.user && updateUser) updateUser(data.user);
      hapticSuccess();
      setSmsSent(true);
      const msg = data.message || 'Code envoyé par SMS.';
      setInfo(data.dev_code ? `${msg}\n\nCode (dev) : ${data.dev_code}` : msg);
      if (data.dev_code) setCode(data.dev_code);
    } catch (e) {
      hapticError();
      setError(extractErrorMessage(e, "Le SMS n'a pas pu être envoyé"));
    } finally {
      setResending(false);
    }
  };

  const onSubmitSms = async () => {
    setError(null);
    if (!code.trim()) {
      setError('Le code est requis.');
      return;
    }
    setLoading(true);
    try {
      const data = await confirmPhone(code.trim());
      if (data.user && updateUser) updateUser(data.user);
      hapticSuccess();
      close();
    } catch (e) {
      hapticError();
      setError(extractErrorMessage(e, 'Confirmation impossible'));
    } finally {
      setLoading(false);
    }
  };

  const renderTab = (value, label) => (
    <Pressable
      key={value}
      onPress={() => switchMode(value)}
      style={[styles.tab, mode === value && styles.tabActive]}
      accessibilityRole="tab"
      accessibilityState={{ selected: mode === value }}
    >
      <Text style={[styles.tabText, mode === value && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );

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
            <Text style={styles.brand}>Confirmez votre compte</Text>
            <Text style={styles.subtitle}>
              Par e-mail ou par SMS, avec un code à 6 chiffres. Après confirmation, vous recevrez un
              message de bienvenue.
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.tabs}>
              {renderTab('email', 'Par e-mail')}
              {renderTab('sms', 'Par SMS')}
            </View>

            <ErrorBanner message={error} />
            {info ? <Text style={styles.info}>{info}</Text> : null}

            {mode === 'email' ? (
              <>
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
                  onChangeText={(v) => setCode(onlyDigits(v))}
                  keyboardType="number-pad"
                  placeholder="000000"
                />
                <Button
                  title="Confirmer"
                  onPress={onSubmitEmail}
                  loading={loading}
                  style={styles.submitBtn}
                />
                <Button
                  title="Renvoyer le code"
                  variant="secondary"
                  onPress={onResendEmail}
                  loading={resending}
                />
              </>
            ) : !user ? (
              <Text style={styles.notice}>
                Connectez-vous pour recevoir un code de confirmation par SMS.
              </Text>
            ) : (
              <>
                <Field
                  label="Numéro de téléphone"
                  value={telephone}
                  onChangeText={setTelephone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  placeholder="+228 90 00 00 00"
                />
                {smsSent ? (
                  <>
                    <Field
                      label="Code reçu par SMS"
                      value={code}
                      onChangeText={(v) => setCode(onlyDigits(v))}
                      keyboardType="number-pad"
                      autoComplete="sms-otp"
                      textContentType="oneTimeCode"
                      placeholder="000000"
                    />
                    <Button
                      title="Confirmer mon numéro"
                      onPress={onSubmitSms}
                      loading={loading}
                      style={styles.submitBtn}
                    />
                    <Button
                      title="Renvoyer le code"
                      variant="secondary"
                      onPress={onSendSms}
                      loading={resending}
                    />
                  </>
                ) : (
                  <Button
                    title="Recevoir le code par SMS"
                    onPress={onSendSms}
                    loading={resending}
                    style={styles.submitBtn}
                  />
                )}
              </>
            )}

            <Pressable onPress={close} style={styles.link}>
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
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: 4,
    marginBottom: spacing.md,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radii.sm },
  tabActive: { backgroundColor: colors.surface },
  tabText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  tabTextActive: { color: colors.primary },
  info: { color: colors.success || '#047857', marginBottom: spacing.md, fontSize: 13 },
  notice: { color: colors.textMuted, fontSize: 14, marginBottom: spacing.md },
  submitBtn: { marginTop: spacing.sm, marginBottom: spacing.sm },
  link: { alignItems: 'center', paddingVertical: spacing.sm },
  linkText: { color: colors.primary, fontWeight: '600' },
});
