import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, Timestamp } from 'firebase/firestore';
import { Check, Copy, Search } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ADMIN_EMAIL, AppUserRecord } from '../types/expense';

interface AdminUsersSectionProps {
  currentUserId: string;
}

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const UserAvatar: React.FC<{ photoURL: string; displayName: string }> = ({
  photoURL,
  displayName,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={`${displayName} profile photo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center justify-center shrink-0"
    >
      {getInitials(displayName)}
    </div>
  );
};

export const AdminUsersSection: React.FC<AdminUsersSectionProps> = ({
  currentUserId,
}) => {
  const [users, setUsers] = useState<AppUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = onSnapshot(
      collection(db, 'appUsers'),
      (snapshot) => {
        const list: AppUserRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const firstSeen =
            data.firstSeenAt instanceof Timestamp
              ? data.firstSeenAt.toMillis()
              : 0;
          const lastActive =
            data.lastActiveAt instanceof Timestamp
              ? data.lastActiveAt.toMillis()
              : 0;
          return {
            userId: String(data.userId ?? docSnap.id),
            displayName: String(data.displayName ?? 'Student'),
            email: String(data.email ?? ''),
            photoURL: String(data.photoURL ?? ''),
            expenseCount: Number(data.expenseCount ?? 0),
            firstSeenAtMs: firstSeen,
            lastActiveAtMs: lastActive,
          };
        });
        list.sort((a, b) => b.lastActiveAtMs - a.lastActiveAtMs);
        setUsers(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'appUsers');
      },
    );

    return () => unsubscribe();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const activeLast7DaysCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return users.filter((u) => u.lastActiveAtMs >= cutoff).length;
  }, [users]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <section
      id="admin-users"
      aria-labelledby="admin-users-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-blue-900">
            Admin Directory · {ADMIN_EMAIL}
          </p>
          <h2 id="admin-users-heading" className="mt-0.5 text-base font-semibold text-slate-900">
            People Using This App
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {users.length} {users.length === 1 ? 'person' : 'people'} signed in
            {' · '}
            {activeLast7DaysCount} active in last 7 days
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or email..."
              aria-label="Search app users by name or email"
              className="w-full sm:w-64 h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:border-blue-700"
            />
          </div>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span className="text-emerald-700">Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy App Link</span>
              </>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-5 space-y-3" aria-busy="true" aria-label="Loading app users">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            {searchQuery.trim()
              ? 'No users match your search.'
              : 'No friends have signed in yet.'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {searchQuery.trim()
              ? 'Try clearing the search box to see everyone.'
              : 'Share the app link above—anyone who signs in with Google will appear here.'}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th scope="col" className="py-2.5 pr-4">
                  User
                </th>
                <th scope="col" className="py-2.5 px-4">
                  Google Email
                </th>
                <th scope="col" className="py-2.5 px-4 text-right whitespace-nowrap">
                  Expenses Logged
                </th>
                <th scope="col" className="py-2.5 px-4 whitespace-nowrap">
                  First Joined
                </th>
                <th scope="col" className="py-2.5 pl-4 whitespace-nowrap">
                  Last Active
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredUsers.map((appUser) => {
                const isSelf = appUser.userId === currentUserId;
                return (
                  <tr
                    key={appUser.userId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          photoURL={appUser.photoURL}
                          displayName={appUser.displayName}
                        />
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900 truncate block">
                            {appUser.displayName}
                            {isSelf ? ' (You · Admin)' : ''}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-xs whitespace-nowrap">
                      {appUser.email}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {appUser.expenseCount}
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-xs font-mono tabular-nums whitespace-nowrap">
                      {formatDateTime(appUser.firstSeenAtMs)}
                    </td>
                    <td className="py-3 pl-4 text-slate-600 text-xs font-mono tabular-nums whitespace-nowrap">
                      {formatDateTime(appUser.lastActiveAtMs)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
