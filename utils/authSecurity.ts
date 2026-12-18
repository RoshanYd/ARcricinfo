/**
 * Client-side authentication security & password strength utilities.
 * Server-side password hashing uses bcrypt inside Supabase Auth (GoTrue)
 * over HTTPS/TLS, and scrypt + timing-safe verification on the backend API.
 */

export interface PasswordValidationResult {
    isValid: boolean;
    score: 0 | 1 | 2 | 3 | 4;
    label: 'Very Weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
    checks: {
        minLength: boolean;
        hasUpper: boolean;
        hasLower: boolean;
        hasNumber: boolean;
        hasSpecial: boolean;
        notCommon: boolean;
    };
    errors: string[];
}

const COMMON_WEAK_PASSWORDS = new Set([
    '123456', '12345678', '123456789', '1234567890',
    'password', 'password1', 'password123', 'qwerty', 'qwerty123',
    'abc123', 'admin123', 'letmein', 'welcome', 'monkey', 'dragon',
    'cricket', 'cricket123', 'arcricinfo', 'mock_mobile_password_2025',
]);

export function evaluatePasswordStrength(password: string): PasswordValidationResult {
    const trimmed = password || '';
    const checks = {
        minLength: trimmed.length >= 8,
        hasUpper: /[A-Z]/.test(trimmed),
        hasLower: /[a-z]/.test(trimmed),
        hasNumber: /[0-9]/.test(trimmed),
        hasSpecial: /[^A-Za-z0-9]/.test(trimmed),
        notCommon: !COMMON_WEAK_PASSWORDS.has(trimmed.toLowerCase()),
    };

    const errors: string[] = [];
    if (!checks.minLength) errors.push('At least 8 characters');
    if (!checks.hasUpper) errors.push('At least 1 uppercase letter');
    if (!checks.hasLower) errors.push('At least 1 lowercase letter');
    if (!checks.hasNumber) errors.push('At least 1 number');
    if (!checks.hasSpecial) errors.push('At least 1 special character (!@#$...)');
    if (!checks.notCommon) errors.push('Password is too common');

    let passedCount = 0;
    if (checks.minLength) passedCount++;
    if (checks.hasUpper && checks.hasLower) passedCount++;
    if (checks.hasNumber) passedCount++;
    if (checks.hasSpecial) passedCount++;

    let score: 0 | 1 | 2 | 3 | 4 = 0;
    if (!checks.notCommon && trimmed.length > 0) {
        score = 1;
    } else if (trimmed.length === 0) {
        score = 0;
    } else {
        score = Math.min(4, passedCount) as 0 | 1 | 2 | 3 | 4;
    }

    const labels: Record<0 | 1 | 2 | 3 | 4, PasswordValidationResult['label']> = {
        0: 'Very Weak',
        1: 'Weak',
        2: 'Fair',
        3: 'Good',
        4: 'Strong',
    };

    const isValid =
        checks.minLength &&
        checks.hasUpper &&
        checks.hasLower &&
        checks.hasNumber &&
        checks.hasSpecial &&
        checks.notCommon;

    return {
        isValid,
        score,
        label: labels[score],
        checks,
        errors,
    };
}

export function normalizeEmail(raw: string): string {
    return raw.trim().toLowerCase();
}

export function sanitizeDisplayText(raw: string, maxLength = 100): string {
    return raw.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

/**
 * Generates a Web Crypto SHA-256 hex digest (for client-side request/device integrity tokens).
 */
export async function sha256Hex(value: string): Promise<string> {
    if (typeof window === 'undefined' || !window.crypto?.subtle) {
        return '';
    }
    const data = new TextEncoder().encode(value);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}
