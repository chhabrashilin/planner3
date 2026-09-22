import { useState, type FormEvent } from 'react';
import {
  stages,
  updateProfileSchema,
  type User,
} from '../../../shared/contracts.js';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.js';
export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false);
  if (!user) return null;
  const p = user.profile,
    prefs = user.preferences;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget),
      value = (key: string) => String(data.get(key) || '');
    const tags = (key: string) =>
      value(key)
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    setError('');
    setSaved(false);
    const input = updateProfileSchema.safeParse({
      name: value('name'),
      profile: {
        companyName: value('companyName'),
        tagline: value('tagline'),
        description: value('description'),
        stage: value('stage'),
        industry: tags('industry'),
        skills: tags('skills'),
        lookingFor: tags('lookingFor'),
        location: { city: value('city'), country: value('country') },
        website: value('website'),
        linkedin: value('linkedin'),
      },
      preferences: {
        minStage: value('minStage'),
        maxStage: value('maxStage'),
        industries: tags('industries'),
      },
    });
    if (!input.success) {
      setError(
        input.error.issues
          .map((i) => i.path.join('.') + ': ' + i.message)
          .join('; '),
      );
      return;
    }
    setBusy(true);
    try {
      updateUser(
        await api<User>('/founders/profile', {
          method: 'PUT',
          body: JSON.stringify(input.data),
        }),
      );
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="page-heading">
        <p className="eyebrow">MAKE A GOOD INTRODUCTION</p>
        <h1>Your story, in your words.</h1>
        <p>
          Help the right collaborators understand what you are building and what
          you bring.
        </p>
      </section>
      <form
        className="profile-form"
        onSubmit={submit}
        onInput={() => setSaved(false)}
      >
        <fieldset disabled={busy} aria-label="Profile details">
          <section className="form-section">
            <div>
              <h2>The essentials</h2>
              <p>Your profile is visible to signed-in founders.</p>
            </div>
            <div className="fields">
              <label>
                Full name
                <input
                  name="name"
                  defaultValue={user.name}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </label>
              <label>
                Company name
                <input
                  name="companyName"
                  defaultValue={p.companyName}
                  maxLength={120}
                />
              </label>
              <label className="wide">
                One-line introduction
                <input
                  name="tagline"
                  defaultValue={p.tagline}
                  maxLength={180}
                />
              </label>
              <label className="wide">
                About you and your company
                <textarea
                  name="description"
                  defaultValue={p.description}
                  rows={5}
                  maxLength={2000}
                />
              </label>
              <label>
                Industry (comma-separated)
                <input
                  name="industry"
                  defaultValue={p.industry.join(', ')}
                  placeholder="saas, healthcare"
                />
              </label>
              <label>
                Startup stage
                <select name="stage" defaultValue={p.stage}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                City
                <input
                  name="city"
                  defaultValue={p.location.city}
                  maxLength={100}
                />
              </label>
              <label>
                Country
                <input
                  name="country"
                  defaultValue={p.location.country}
                  maxLength={100}
                />
              </label>
            </div>
          </section>
          <section className="form-section">
            <div>
              <h2>A good fit</h2>
              <p>Use up to 12 comma-separated terms per field.</p>
            </div>
            <div className="fields">
              <label className="wide">
                Skills
                <input
                  name="skills"
                  defaultValue={p.skills.join(', ')}
                  placeholder="engineering, design, sales"
                />
              </label>
              <label className="wide">
                Looking for
                <input
                  name="lookingFor"
                  defaultValue={p.lookingFor.join(', ')}
                  placeholder="co-founder, advisor"
                />
              </label>
              <label>
                Company website
                <input
                  name="website"
                  type="url"
                  defaultValue={p.website}
                  maxLength={500}
                  placeholder="https://"
                />
              </label>
              <label>
                LinkedIn URL
                <input
                  name="linkedin"
                  type="url"
                  defaultValue={p.linkedin}
                  maxLength={500}
                  placeholder="https://"
                />
              </label>
            </div>
          </section>
          <section className="form-section">
            <div>
              <h2>Discovery preferences</h2>
              <p>Private filters applied to your discovery feed.</p>
            </div>
            <div className="fields">
              <label>
                Earliest stage
                <select name="minStage" defaultValue={prefs.minStage}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Latest stage
                <select name="maxStage" defaultValue={prefs.maxStage}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="wide">
                Preferred industries
                <input
                  name="industries"
                  defaultValue={prefs.industries.join(', ')}
                  placeholder="Leave empty for all industries"
                />
              </label>
            </div>
          </section>
          <div className="form-footer">
            <p className="small">
              Your email ({user.email}) is shared only with mutual matches.
            </p>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="notice success" role="status">
                Profile saved.
              </p>
            )}
            <button disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
