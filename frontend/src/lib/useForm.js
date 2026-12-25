import { useRef, useState } from 'react';

/**
 * Small form state with inline validation.
 *  - `rules` maps a field to a function returning an error message, or a falsy value when it is fine.
 *  - A field is checked when you leave it, then live while you correct it.
 *  - Field errors from the API (`details: [{ path, message }]`) land on the matching inputs.
 */
export function useForm(initial, rules = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Always the newest values. Password managers can fill several fields before React re-renders.
  const latest = useRef(initial);

  const check = (name, all) => rules[name]?.(all[name], all) || undefined;
  const update = (patch) => {
    latest.current = { ...latest.current, ...patch };
    setValues(latest.current);
  };

  const set = (name, value) => {
    update({ [name]: value });
    setErrors((e) => (e[name] ? { ...e, [name]: check(name, latest.current) } : e));
  };

  const fill = (patch) => {
    update(patch);
    setErrors({});
    setFormError(null);
  };

  const blur = (name) => {
    // Leaving an untouched empty field isn't a mistake yet; submitting catches it.
    if (latest.current[name] !== '') setErrors((e) => ({ ...e, [name]: check(name, latest.current) }));
  };

  const submit = (action) => async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const current = latest.current;
    const showErrors = (found) => {
      setErrors(found);
      const first = Object.keys(found)[0];
      if (first) requestAnimationFrame(() => form.elements[first]?.focus?.());
    };

    const found = Object.fromEntries(Object.keys(rules).map((n) => [n, check(n, current)]).filter(([, message]) => message));
    setFormError(null);
    showErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await action(current);
    } catch (err) {
      const fromApi = Object.fromEntries((err.details || []).filter((d) => d.path in current).map((d) => [d.path, d.message]));
      if (Object.keys(fromApi).length) showErrors(fromApi);
      else setFormError(err);
    } finally {
      setBusy(false);
    }
  };

  return { values, errors, formError, busy, set, fill, blur, submit };
}

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export const isHttpsUrl = (v) => {
  try {
    return new URL(v.trim()).protocol === 'https:';
  } catch {
    return false;
  }
};
