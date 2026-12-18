import React, { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { saveProfile } from '../utils/db';
import {
    evaluatePasswordStrength,
    normalizeEmail,
    sanitizeDisplayText,
} from '../utils/authSecurity';
import {
    Trophy, Eye, EyeOff, Mail, Lock, User, ArrowRight,
    Loader2, CheckCircle, AlertCircle, RotateCcw, Phone, ShieldCheck, KeyRound
} from 'lucide-react';

// Google "G" SVG icon
const GoogleIcon = () => (
    <svg viewBox="0 0 48 48" className="w-5 h-5" xmlns="http://www.w3.org/2000/svg">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
        <path fill="none" d="M0 0h48v48H0z"/>
    </svg>
);

export type AuthMode = 'LOGIN' | 'SIGNUP' | 'FORGOT' | 'EMAIL_OTP' | 'VERIFY_EMAIL' | 'RESET_PASSWORD';
type AuthMethod = 'PASSWORD' | 'OTP';

interface AuthScreenProps {
    onAuthSuccess: () => void;
    initialMode?: AuthMode;
    onPasswordResetComplete?: () => void;
}

const LOGO_URL = 'https://i.postimg.cc/fRdWdn9t/20251127-224320.png';

// ─── Reusable Input ───────────────────────────────────────────────────────────
const InputField = ({
    id, label, type = 'text', value, onChange, placeholder, icon: Icon, rightElement, error, autoComplete,
}: {
    id: string; label: string; type?: string; value: string;
    onChange: (v: string) => void; placeholder: string;
    icon: React.ElementType; rightElement?: React.ReactNode; error?: string; autoComplete?: string;
}) => (
    <div className="space-y-1.5">
        <label htmlFor={id} className="block text-sm font-semibold text-slate-300">
            {label}
        </label>
        <div className="relative">
            <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
                id={id}
                type={type}
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                autoComplete={autoComplete}
                className={`w-full pl-10 pr-10 py-3 bg-white/5 border rounded-xl text-white placeholder-slate-500 outline-none transition-all duration-200 focus:ring-2 focus:ring-yellow-400/50 focus:border-yellow-400 ${error ? 'border-red-400 bg-red-500/10' : 'border-white/10 hover:border-white/20 focus:bg-white/8'}`}
            />
            {rightElement && (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2">{rightElement}</div>
            )}
        </div>
        {error && (
            <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 flex-shrink-0" /> {error}
            </p>
        )}
    </div>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
    onAuthSuccess,
    initialMode = 'LOGIN',
    onPasswordResetComplete,
}) => {
    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [authMethod, setAuthMethod] = useState<AuthMethod>('PASSWORD');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [mobile, setMobile] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [otpToken, setOtpToken] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [resendingEmail, setResendingEmail] = useState(false);
    const [needsConfirmation, setNeedsConfirmation] = useState(false);
    const [otpSent, setOtpSent] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        setMode(initialMode);
    }, [initialMode]);

    const passwordStrength = evaluatePasswordStrength(password);

    const clearState = (newMode: AuthMode, keepMessages = false) => {
        setMode(newMode);
        if (!keepMessages) {
            setErrorMsg('');
            setSuccessMsg('');
        }
        setErrors({});
        setNeedsConfirmation(false);
        setOtpSent(false);
        setPassword('');
        setConfirmPassword('');
        setOtpToken('');
    };

    const validate = (): boolean => {
        const newErrors: Record<string, string> = {};
        const cleanEmail = normalizeEmail(email);

        if (mode !== 'RESET_PASSWORD') {
            if (!cleanEmail) newErrors.email = 'Email address is required';
            else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) newErrors.email = 'Enter a valid email address';
        }

        if (mode === 'EMAIL_OTP') {
            if (otpSent && !/^\d{6,8}$/.test(otpToken.trim())) {
                newErrors.otpToken = 'Enter the 6-digit code sent to your email';
            }
            setErrors(newErrors);
            return Object.keys(newErrors).length === 0;
        }

        if (mode === 'LOGIN' && authMethod === 'PASSWORD') {
            if (!password) newErrors.password = 'Password is required';
        }

        if (mode === 'SIGNUP' || mode === 'RESET_PASSWORD') {
            if (mode === 'SIGNUP' && !sanitizeDisplayText(name)) {
                newErrors.name = 'Full name is required';
            }
            if (mode === 'SIGNUP' && mobile.trim() && !/^\+?[0-9]{10,15}$/.test(mobile.replace(/[\s-]/g, ''))) {
                newErrors.mobile = 'Enter a valid 10-digit mobile number';
            }
            if (!password) {
                newErrors.password = 'Password is required';
            } else if (!passwordStrength.isValid) {
                newErrors.password = passwordStrength.errors[0] || 'Choose a stronger password';
            }
            if (password !== confirmPassword) {
                newErrors.confirmPassword = 'Passwords do not match';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleGoogleSignIn = async () => {
        setGoogleLoading(true);
        setErrorMsg('');
        setNeedsConfirmation(false);
        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: window.location.origin,
                    queryParams: {
                        access_type: 'offline',
                        prompt: 'select_account',
                    },
                },
            });
            if (error) throw error;
        } catch (err: any) {
            setErrorMsg(err.message || 'Google sign-in failed. Please try again.');
            setGoogleLoading(false);
        }
    };

    const handleResendConfirmation = async () => {
        const cleanEmail = normalizeEmail(email);
        if (!cleanEmail) return;
        setResendingEmail(true);
        setErrorMsg('');
        try {
            const { error } = await supabase.auth.resend({
                type: 'signup',
                email: cleanEmail,
                options: {
                    emailRedirectTo: window.location.origin,
                },
            });
            if (error) throw error;
            setSuccessMsg(`Verification link resent to ${cleanEmail}. Check your inbox and spam folder.`);
            setNeedsConfirmation(false);
        } catch (err: any) {
            setErrorMsg(err.message || 'Could not resend confirmation email.');
        } finally {
            setResendingEmail(false);
        }
    };

    const handleEmailOtpSubmit = async () => {
        const cleanEmail = normalizeEmail(email);
        if (!validate()) return;
        setLoading(true);
        setErrorMsg('');
        setSuccessMsg('');

        try {
            if (!otpSent) {
                const { error } = await supabase.auth.signInWithOtp({
                    email: cleanEmail,
                    options: {
                        shouldCreateUser: true,
                        emailRedirectTo: window.location.origin,
                    },
                });
                if (error) throw error;
                setOtpSent(true);
                setSuccessMsg(`We sent a verification code & sign-in link to ${cleanEmail}.`);
            } else {
                const { data, error } = await supabase.auth.verifyOtp({
                    email: cleanEmail,
                    token: otpToken.trim(),
                    type: 'email',
                });
                if (error) throw error;
                if (data.session) {
                    onAuthSuccess();
                }
            }
        } catch (err: any) {
            setErrorMsg(err.message || 'OTP verification failed. Please check the code and try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (mode === 'EMAIL_OTP') {
            return handleEmailOtpSubmit();
        }

        if (mode === 'LOGIN' && authMethod === 'OTP') {
            setMode('EMAIL_OTP');
            return handleEmailOtpSubmit();
        }

        if (!validate()) return;
        setLoading(true);
        setErrorMsg('');
        setSuccessMsg('');
        setNeedsConfirmation(false);

        const cleanEmail = normalizeEmail(email);
        const cleanName = sanitizeDisplayText(name);
        const cleanMobile = mobile.replace(/[\s-]/g, '').trim();

        try {
            if (mode === 'LOGIN') {
                const { data, error } = await supabase.auth.signInWithPassword({
                    email: cleanEmail,
                    password,
                });
                if (error) {
                    if (error.message.toLowerCase().includes('email not confirmed')) {
                        setNeedsConfirmation(true);
                    }
                    throw error;
                }
                if (data.session) {
                    onAuthSuccess();
                }
            } else if (mode === 'SIGNUP') {
                const { data, error } = await supabase.auth.signUp({
                    email: cleanEmail,
                    password,
                    options: {
                        emailRedirectTo: window.location.origin,
                        data: {
                            full_name: cleanName,
                            ...(cleanMobile ? { mobile_no: cleanMobile } : {}),
                        },
                    },
                });
                if (error) throw error;

                if (data.user && data.session) {
                    await saveProfile(data.user.id, {
                        name: cleanName,
                        email: cleanEmail,
                        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=1e40af&color=fff&size=200`,
                        mobileNo: cleanMobile || undefined,
                    });
                    onAuthSuccess();
                } else {
                    setSuccessMsg(`Verification email sent to ${cleanEmail}. Confirm your email from any browser, then sign in.`);
                    setMode('VERIFY_EMAIL');
                    setPassword('');
                    setConfirmPassword('');
                }
            } else if (mode === 'FORGOT') {
                const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                    redirectTo: window.location.origin,
                });
                if (error) throw error;
                setSuccessMsg(`Password reset link sent to ${cleanEmail}. Open it in any browser to set a new password.`);
            } else if (mode === 'RESET_PASSWORD') {
                const { error } = await supabase.auth.updateUser({ password });
                if (error) throw error;
                setSuccessMsg('Password updated securely! Signing you in...');
                setPassword('');
                setConfirmPassword('');
                setTimeout(() => {
                    onPasswordResetComplete?.();
                    onAuthSuccess();
                }, 900);
            }
        } catch (err: unknown) {
            const msg = (err as Error).message || 'Authentication failed. Please try again.';
            setErrorMsg(msg);
        } finally {
            setLoading(false);
        }
    };

    const strengthColors = [
        'bg-slate-600',
        'bg-red-500',
        'bg-amber-500',
        'bg-blue-500',
        'bg-emerald-500',
    ];

    return (
        <div
            className="w-full relative overflow-hidden rounded-2xl bg-slate-900 py-8 px-4 flex flex-col items-center"
            style={{
                background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #0c2340 70%, #0f172a 100%)',
            }}
        >
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-600 rounded-full blur-[120px] opacity-20 animate-pulse" />
                <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-indigo-600 rounded-full blur-[120px] opacity-20 animate-pulse" style={{ animationDelay: '1s' }} />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-yellow-500 rounded-full blur-[150px] opacity-5" />
            </div>

            <div className="relative z-10 w-full max-w-md">
                <div className="text-center mb-6">
                    <div className="flex items-center justify-center gap-3 mb-3">
                        <div className="relative">
                            <div className="absolute inset-0 bg-yellow-400 rounded-full blur-md opacity-40" />
                            <img
                                src={LOGO_URL}
                                alt="ARcricinfo"
                                className="relative w-14 h-14 rounded-full border-2 border-yellow-400/60 object-cover shadow-xl"
                                onError={e => {
                                    (e.target as HTMLImageElement).style.display = 'none';
                                    const next = (e.target as HTMLImageElement).nextElementSibling;
                                    if (next) (next as HTMLElement).style.display = 'flex';
                                }}
                            />
                            <div className="hidden w-14 h-14 rounded-full bg-yellow-400/20 border-2 border-yellow-400/60 items-center justify-center">
                                <Trophy className="w-7 h-7 text-yellow-400" />
                            </div>
                        </div>
                        <div className="text-left">
                            <h1 className="text-2xl font-black text-white tracking-tight">ARcricinfo</h1>
                            <p className="text-yellow-400 text-[11px] font-semibold tracking-widest uppercase flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5" /> Secured Auth · PKCE
                            </p>
                        </div>
                    </div>
                </div>

                <div
                    className="rounded-2xl p-6 sm:p-8 shadow-2xl"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)' }}
                >
                    {googleLoading && (
                        <div className="mb-5 p-4 rounded-xl flex items-center gap-3 border border-blue-500/30 bg-blue-500/10">
                            <Loader2 className="w-5 h-5 text-blue-400 animate-spin shrink-0" />
                            <div>
                                <p className="text-blue-300 text-sm font-semibold">Redirecting to Google…</p>
                                <p className="text-blue-400/70 text-xs">OAuth 2.0 PKCE session will resume automatically.</p>
                            </div>
                        </div>
                    )}

                    {(mode === 'LOGIN' || mode === 'SIGNUP') && (
                        <div className="flex bg-white/5 rounded-xl p-1 mb-5 border border-white/5">
                            {(['LOGIN', 'SIGNUP'] as AuthMode[]).map(m => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => clearState(m)}
                                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ${mode === m
                                        ? 'bg-yellow-400 text-slate-900 shadow-lg shadow-yellow-400/20'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    {m === 'LOGIN' ? 'Sign In' : 'Sign Up'}
                                </button>
                            ))}
                        </div>
                    )}

                    {mode === 'LOGIN' && (
                        <div className="flex bg-white/5 rounded-xl p-1 mb-5 border border-white/5">
                            <button
                                type="button"
                                onClick={() => { setAuthMethod('PASSWORD'); setErrors({}); setErrorMsg(''); }}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${authMethod === 'PASSWORD' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}
                            >
                                <Lock className="w-3.5 h-3.5" /> Email & Password
                            </button>
                            <button
                                type="button"
                                onClick={() => { setAuthMethod('OTP'); setMode('EMAIL_OTP'); setErrors({}); setErrorMsg(''); setOtpSent(false); }}
                                className="flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 text-slate-400 hover:text-white"
                            >
                                <KeyRound className="w-3.5 h-3.5" /> Email OTP Code
                            </button>
                        </div>
                    )}

                    {(mode === 'FORGOT' || mode === 'EMAIL_OTP' || mode === 'VERIFY_EMAIL') && (
                        <button
                            type="button"
                            onClick={() => { setAuthMethod('PASSWORD'); clearState('LOGIN'); }}
                            className="flex items-center gap-2 text-slate-400 hover:text-white text-sm mb-5 transition-colors"
                        >
                            <RotateCcw className="w-4 h-4" /> Back to Sign In
                        </button>
                    )}

                    {mode === 'RESET_PASSWORD' && (
                        <div className="mb-5">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2">
                                <KeyRound className="w-5 h-5 text-yellow-400" /> Set New Password
                            </h2>
                            <p className="text-xs text-slate-400 mt-1">
                                Create a strong new password for your account.
                            </p>
                        </div>
                    )}

                    {mode === 'VERIFY_EMAIL' && (
                        <div className="text-center space-y-4">
                            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                                <Mail className="w-7 h-7 text-emerald-400" />
                            </div>
                            <h2 className="text-lg font-bold text-white">Verify Your Email</h2>
                            <p className="text-sm text-slate-300 leading-relaxed">
                                {successMsg || `A verification link has been sent to ${email}.`}
                            </p>
                            <button
                                type="button"
                                onClick={handleResendConfirmation}
                                disabled={resendingEmail}
                                className="w-full py-2.5 px-4 rounded-xl border border-yellow-400/40 bg-yellow-400/10 text-yellow-300 text-sm font-bold hover:bg-yellow-400/20 transition-colors disabled:opacity-50"
                            >
                                {resendingEmail ? 'Sending...' : 'Resend Verification Email'}
                            </button>
                        </div>
                    )}

                    {successMsg && mode !== 'VERIFY_EMAIL' && (
                        <div className="mb-4 p-4 bg-green-500/10 border border-green-500/30 rounded-xl flex items-start gap-3">
                            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                            <p className="text-green-300 text-sm">{successMsg}</p>
                        </div>
                    )}

                    {errorMsg && (
                        <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl space-y-2">
                            <div className="flex items-start gap-3">
                                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                                <p className="text-red-300 text-sm">{errorMsg}</p>
                            </div>
                            {needsConfirmation && (
                                <button
                                    type="button"
                                    onClick={handleResendConfirmation}
                                    disabled={resendingEmail}
                                    className="ml-8 text-xs font-bold text-yellow-400 hover:text-yellow-300 underline"
                                >
                                    {resendingEmail ? 'Resending verification email...' : 'Resend verification email →'}
                                </button>
                            )}
                        </div>
                    )}

                    {mode !== 'VERIFY_EMAIL' && (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {mode === 'SIGNUP' && (
                                <InputField
                                    id="name" label="Full Name" value={name}
                                    onChange={setName} placeholder="e.g. Virat Kohli"
                                    icon={User} error={errors.name} autoComplete="name"
                                />
                            )}

                            {mode !== 'RESET_PASSWORD' && (
                                <InputField
                                    id="email" label="Email Address" type="email" value={email}
                                    onChange={setEmail} placeholder="you@example.com"
                                    icon={Mail} error={errors.email} autoComplete="email"
                                />
                            )}

                            {mode === 'SIGNUP' && (
                                <InputField
                                    id="mobile" label="Mobile Number (Optional)" type="tel" value={mobile}
                                    onChange={setMobile} placeholder="10-digit mobile number"
                                    icon={Phone} error={errors.mobile} autoComplete="tel"
                                />
                            )}

                            {mode === 'EMAIL_OTP' && otpSent && (
                                <InputField
                                    id="otpToken" label="6-Digit Email Code" type="text" value={otpToken}
                                    onChange={setOtpToken} placeholder="Enter 6-digit code from email"
                                    icon={KeyRound} error={errors.otpToken} autoComplete="one-time-code"
                                />
                            )}

                            {(mode === 'LOGIN' || mode === 'SIGNUP' || mode === 'RESET_PASSWORD') && (
                                <div>
                                    <InputField
                                        id="password" label={mode === 'RESET_PASSWORD' ? 'New Password' : 'Password'}
                                        type={showPassword ? 'text' : 'password'}
                                        value={password} onChange={setPassword}
                                        placeholder="••••••••"
                                        icon={Lock} error={errors.password}
                                        autoComplete={mode === 'LOGIN' ? 'current-password' : 'new-password'}
                                        rightElement={
                                            <button type="button" onClick={() => setShowPassword(p => !p)} className="text-slate-400 hover:text-white transition-colors">
                                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        }
                                    />

                                    {(mode === 'SIGNUP' || mode === 'RESET_PASSWORD') && password.length > 0 && (
                                        <div className="mt-2.5 space-y-1.5">
                                            <div className="flex items-center gap-1.5">
                                                {[1, 2, 3, 4].map(level => (
                                                    <div
                                                        key={level}
                                                        className={`h-1.5 flex-1 rounded-full transition-colors ${passwordStrength.score >= level ? strengthColors[passwordStrength.score] : 'bg-white/10'}`}
                                                    />
                                                ))}
                                                <span className="text-[11px] font-bold text-slate-300 ml-1.5 min-w-[54px] text-right">
                                                    {passwordStrength.label}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-400">
                                                <span className={passwordStrength.checks.minLength ? 'text-emerald-400' : ''}>• 8+ characters</span>
                                                <span className={passwordStrength.checks.hasUpper ? 'text-emerald-400' : ''}>• Uppercase letter</span>
                                                <span className={passwordStrength.checks.hasLower ? 'text-emerald-400' : ''}>• Lowercase letter</span>
                                                <span className={passwordStrength.checks.hasNumber ? 'text-emerald-400' : ''}>• Number & symbol</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(mode === 'SIGNUP' || mode === 'RESET_PASSWORD') && (
                                <InputField
                                    id="confirmPassword" label="Confirm Password"
                                    type={showConfirm ? 'text' : 'password'}
                                    value={confirmPassword} onChange={setConfirmPassword}
                                    placeholder="••••••••"
                                    icon={Lock} error={errors.confirmPassword}
                                    autoComplete="new-password"
                                    rightElement={
                                        <button type="button" onClick={() => setShowConfirm(p => !p)} className="text-slate-400 hover:text-white transition-colors">
                                            {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    }
                                />
                            )}

                            {mode === 'LOGIN' && (
                                <div className="flex justify-end">
                                    <button type="button" onClick={() => clearState('FORGOT')} className="text-xs text-yellow-400 hover:text-yellow-300 font-medium transition-colors">
                                        Forgot password?
                                    </button>
                                </div>
                            )}

                            <button
                                type="submit" disabled={loading}
                                className="w-full py-3.5 mt-2 rounded-xl font-bold text-slate-900 flex items-center justify-center gap-2 transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed active:scale-95"
                                style={{ background: loading ? '#ca8a04' : 'linear-gradient(135deg, #facc15 0%, #f59e0b 100%)', boxShadow: '0 4px 24px rgba(250,204,21,0.25)' }}
                            >
                                {loading ? (
                                    <><Loader2 className="w-5 h-5 animate-spin" /> Please wait...</>
                                ) : (
                                    <>
                                        {mode === 'LOGIN' && 'Sign In'}
                                        {mode === 'SIGNUP' && 'Create Secure Account'}
                                        {mode === 'FORGOT' && 'Send Reset Link'}
                                        {mode === 'RESET_PASSWORD' && 'Update Password'}
                                        {mode === 'EMAIL_OTP' && (otpSent ? 'Verify Code & Sign In' : 'Send Email Code')}
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>
                    )}

                    {(mode === 'LOGIN' || mode === 'SIGNUP') && (
                        <>
                            <div className="my-5 flex items-center gap-3">
                                <div className="flex-1 h-px bg-white/10" />
                                <span className="text-xs text-slate-400 font-medium shrink-0">or continue with</span>
                                <div className="flex-1 h-px bg-white/10" />
                            </div>

                            <button
                                type="button"
                                onClick={handleGoogleSignIn}
                                disabled={googleLoading || loading}
                                className="w-full flex items-center justify-between py-3.5 px-4 rounded-xl border border-white/20 bg-white/8 hover:bg-white/15 hover:border-white/30 text-white font-semibold text-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] shadow-lg group"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    {googleLoading ? (
                                        <Loader2 className="w-5 h-5 animate-spin text-slate-300 shrink-0" />
                                    ) : (
                                        <div className="shrink-0">
                                            <GoogleIcon />
                                        </div>
                                    )}
                                    <span className="font-semibold text-sm truncate">
                                        {googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}
                                    </span>
                                </div>
                                <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full shrink-0">
                                    ⚡ Recommended
                                </span>
                            </button>
                        </>
                    )}

                    {(mode === 'LOGIN' || mode === 'SIGNUP') && (
                        <div className="mt-6 text-center">
                            <p className="text-slate-500 text-sm">
                                {mode === 'LOGIN' ? "Don't have an account? " : 'Already have an account? '}
                                <button
                                    type="button"
                                    onClick={() => clearState(mode === 'LOGIN' ? 'SIGNUP' : 'LOGIN')}
                                    className="text-yellow-400 hover:text-yellow-300 font-semibold transition-colors"
                                >
                                    {mode === 'LOGIN' ? 'Sign up' : 'Sign in'}
                                </button>
                            </p>
                        </div>
                    )}
                </div>

                <p className="text-center text-slate-500 text-xs mt-5">
                    🔒 Passwords encrypted via TLS &amp; bcrypt/scrypt · Works across all browsers
                </p>
            </div>
        </div>
    );
};
