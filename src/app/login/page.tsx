'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [digits, setDigits] = useState(['', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = phone.trim();
    const valid = /^\+?\d{10,13}$/.test(cleaned);
    if (!valid) {
      setPhoneError('Enter a valid mobile number (10 to 13 digits).');
      return;
    }
    setPhoneError('');
    // TODO(backend): Replace local mock OTP with real SMS OTP request via backend auth API.
    const code = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedCode(code);
    setDigits(['', '', '', '']);
    setOtpError('');
    setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 20);
  }

  function handleDigitChange(index: number, value: string) {
    const clean = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setOtpError('');

    if (clean && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const entered = digits.join('');
    // TODO(backend): Verify OTP token on server and establish authenticated session.
    if (entered === generatedCode) {
      router.push('/');
    } else {
      setOtpError('That code does not match. Try again.');
    }
  }

  const allFilled = digits.every((d) => d.length === 1);

  return (
    <>
      <PageHeader title="Sign in" />
      <main className="px-5 pt-6 pb-8">
        <form onSubmit={handleContinue} noValidate>
          <label htmlFor="mobile-number" className={fieldLabel}>
            Mobile number
          </label>
          <input
            id="mobile-number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 9876543210"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError('');
            }}
            className={fieldInput}
          />
          {phoneError && (
            <p className="mt-2 text-[13px] text-black">{phoneError}</p>
          )}
          <button type="submit" className={`${btnPrimary} mt-4`}>
            Continue
          </button>
        </form>

        {generatedCode && (
          <form onSubmit={handleVerify} className="mt-8 border-t border-neutral-200 pt-6">
            <p className="text-[13px] text-neutral-500">Your code for this sign-in</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-widest text-black">
              {generatedCode}
            </p>
            <p className="mt-1 text-[12px] text-neutral-400">
              No SMS is sent for this step.
            </p>

            <div className="mt-5">
              <span className={fieldLabel}>Enter 4-digit code</span>
              <div className="grid grid-cols-4 gap-3">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    id={`otp-digit-${i}`}
                    aria-label={`Code digit ${i + 1}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(i, e)}
                    className={`${fieldInput} text-center font-mono text-lg font-semibold`}
                  />
                ))}
              </div>
            </div>

            {otpError && (
              <p className="mt-3 text-[13px] text-black">{otpError}</p>
            )}

            <button
              type="submit"
              disabled={!allFilled}
              className={`${btnPrimary} mt-5`}
            >
              Verify
            </button>
          </form>
        )}
      </main>
    </>
  );
}
