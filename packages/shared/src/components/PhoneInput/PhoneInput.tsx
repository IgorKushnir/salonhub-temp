'use client';

import { formatPhone, nationalPhoneDigits } from '../../utils/mask';
import { Input, type InputProps } from '../Input';

export { isCompletePhone } from '../../utils/mask';

export interface PhoneInputProps extends Omit<InputProps, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** `+380671234567`, or a shorter prefix while the user is typing, or `''`. */
  value: string;
  onChange: (value: string) => void;
}

/** A stored foreign number does not fit the mask, so it is shown as it is until the user edits it. */
const display = (value: string) =>
  value.startsWith('+') && !'+38'.startsWith(value.slice(0, 3))
    ? value
    : formatPhone(nationalPhoneDigits(value));

/** Ukrainian phone field with the `+38 (___) ___ __ __` mask. The value has no formatting. */
export function PhoneInput({ value, onChange, placeholder = '+38 (___) ___ __ __', ...rest }: PhoneInputProps) {
  return (
    <Input
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={placeholder}
      value={display(value)}
      onChange={(e) => {
        const national = nationalPhoneDigits(e.target.value);
        onChange(national ? `+38${national}` : '');
      }}
    />
  );
}
