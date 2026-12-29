'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { ADMIN_ROLES, AdminRole, AdminTeamMemberDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function AdminTeamPage() {
  const [members, setMembers] = useState<AdminTeamMemberDoc[]>([]);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('ops');
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'adminTeam'), limit(50)));
    setMembers(snap.docs.map((d) => d.data() as AdminTeamMemberDoc));
  }

  useEffect(() => { load(); }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    try {
      await callFn('adminManageTeam', { action: 'create', email, displayName, role });
      setEmail('');
      setDisplayName('');
      setMsg('Admin account created.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to create admin.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Team</h1>
      <Card>
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div><label className={fieldLabel}>Email</label><input type="email" className={fieldInput} value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div><label className={fieldLabel}>Name</label><input className={fieldInput} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></div>
          <div>
            <label className={fieldLabel}>Role</label>
            <select className={fieldInput} value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              {ADMIN_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="flex items-end"><button type="submit" className={btnPrimary}>Add admin</button></div>
        </form>
      </Card>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-2">
        {members.map((m) => (
          <Card key={m.uid} className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-black">{m.displayName} ({m.email})</p>
              <p className="text-xs text-neutral-500">TOTP: {m.totpEnrolled ? 'Enrolled' : 'Pending'} · Last login: {m.lastLoginAt ?? 'Never'}</p>
            </div>
            <Badge solid={!m.disabled}>{m.role}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}
