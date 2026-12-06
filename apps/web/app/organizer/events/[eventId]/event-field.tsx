type EventFieldProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  error: string | undefined;
  type?: string;
  inputMode?: 'decimal';
  min?: number;
  step?: number;
  placeholder?: string;
  required?: boolean;
  onChange: (value: string) => void;
};

export function EventField({
  error,
  id,
  label,
  onChange,
  ...props
}: EventFieldProps) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <span className="field-error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </>
  );
}
