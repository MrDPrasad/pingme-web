'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Trash2 } from 'lucide-react';
import { FamilyProfileDoc } from '@pingme/shared';
import { useAuth, isAdminRole } from '@/lib/authContext';
import { deleteFamilyProfile, fetchFamilyProfiles, saveFamilyProfile } from '@/lib/repo';
import { InstallPrompt } from '@/components/InstallPrompt';
import { ButtonLink, SectionTitle, btnSecondary, fieldInput } from '@/components/ui';

const ACCOUNT_LINKS = [
  { href: '/addresses', label: 'Saved addresses' },
  { href: '/notifications', label: 'Notifications' },
  { href: '/coupons', label: 'Coupons' },
  { href: '/support', label: 'Help and support' },
  { href: '/privacy', label: 'Privacy and consent' },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const [profiles, setProfiles] = useState<FamilyProfileDoc[]>([]);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');

  useEffect(() => {
    if (!user) return;
    fetchFamilyProfiles(user.uid).then(setProfiles);
  }, [user]);

  async function handleAddProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !name.trim() || !relation.trim()) return;
    const saved = await saveFamilyProfile(user.uid, { name: name.trim(), relation: relation.trim() });
    setProfiles((prev) => [...prev, saved]);
    setName('');
    setRelation('');
  }

  async function handleRemoveProfile(id: string) {
    if (!user) return;
    await deleteFamilyProfile(user.uid, id);
    setProfiles((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <main className="px-4 sm:px-6 pt-8 pb-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-black text-lg font-semibold text-white">
          {(user?.displayName?.[0] ?? user?.email?.[0] ?? 'P').toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-black truncate">
            {user ? user.displayName || 'PINGME Member' : 'Guest'}
          </h1>
          <p className="mt-0.5 text-[14px] text-neutral-500 truncate">
            {user ? (user.email ?? 'Signed in with phone OTP') : 'Sign in to manage bookings'}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <InstallPrompt />
      </div>

      <SectionTitle>Account</SectionTitle>
      <div className="divide-y divide-neutral-100 border-t border-b border-neutral-100">
        {ACCOUNT_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-h-[52px] items-center justify-between py-3 hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <span className="text-[15px] font-medium text-black">{item.label}</span>
            <ChevronRight className="h-5 w-5 text-neutral-400" strokeWidth={1.6} />
          </Link>
        ))}
        {isAdminRole(role) && (
          <Link href="/admin" className="flex min-h-[52px] items-center justify-between py-3 hover-surface">
            <span className="text-[15px] font-semibold text-black">Admin panel</span>
            <ChevronRight className="h-5 w-5 text-black" strokeWidth={1.8} />
          </Link>
        )}
      </div>

      {user && (
        <>
          <SectionTitle>Family profiles</SectionTitle>
          <p className="mb-3 text-[13px] text-neutral-500">
            Save names of family members you book services for.
          </p>
          <div className="space-y-2 mb-4">
            {profiles.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3">
                <div>
                  <p className="text-[14px] font-medium text-black">{p.name}</p>
                  <p className="text-[12px] text-neutral-500">{p.relation}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => handleRemoveProfile(p.id)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 hover-surface"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddProfile} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldInput}
            />
            <input
              type="text"
              placeholder="Relation (e.g. Mother)"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className={fieldInput}
            />
            <button type="submit" className={btnSecondary}>Add profile</button>
          </form>
        </>
      )}

      <div className="mt-8">
        {user ? (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push('/welcome');
            }}
            className={btnSecondary}
          >
            Sign out
          </button>
        ) : (
          <ButtonLink href="/login" variant="primary">Sign in</ButtonLink>
        )}
      </div>
    </main>
  );
}
