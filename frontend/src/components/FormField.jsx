import { useField } from 'formik';

export default function FormField({ label, mono = false, ...props }) {
  const [field, meta] = useField(props);
  const hasError = meta.touched && meta.error;

  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={props.id || props.name} className="block text-sm font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <input
        {...field}
        {...props}
        className={[
          'w-full rounded-lg border bg-paper px-3.5 py-2.5 text-ink placeholder:text-ink-soft/50',
          'focus:outline-none focus:ring-2 focus:ring-settle/40 focus:border-settle transition-colors',
          mono ? 'font-mono-tab tracking-widest' : 'font-body',
          hasError ? 'border-owe' : 'border-hairline',
        ].join(' ')}
      />
      {hasError && <p className="mt-1.5 text-xs text-owe">{meta.error}</p>}
    </div>
  );
}
