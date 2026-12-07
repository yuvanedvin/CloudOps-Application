import { useState } from 'react';
import type { FormEvent } from 'react';

import { getErrorMessage } from '../../api/client';
import { roleLabel } from '../../lib/format';
import { useAuth } from './useAuth';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user) {
    return null;
  }

  const name = draftName ?? user.name;
  const canSave = !saving && name.trim().length > 0 && name.trim() !== user.name;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await updateProfile(name.trim());
      setDraftName(null);
      setSaved(true);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={handleSubmit}>
      <div className="card-heading">
        <h3>Profile details</h3>
      </div>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {saved && <p role="status">Profile saved.</p>}
      <div className="form-grid">
        <label className="field">
          <span>Display name</span>
          <input
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setDraftName(event.target.value);
              setSaved(false);
              setError(null);
            }}
            maxLength={100}
            required
            disabled={saving}
          />
        </label>
        <label className="field">
          <span>Email</span>
          <input type="email" value={user.email} readOnly />
        </label>
        <label className="field">
          <span>Role</span>
          <input value={roleLabel(user.role)} readOnly />
        </label>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={!canSave}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
