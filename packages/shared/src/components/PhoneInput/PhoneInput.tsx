'use client';

import { formatPhone, nationalPhoneDigits } from '../../utils/mask';
import { Input, type InputProps } from '../Input';

export { isCompletePhone } from '../../utils/mask';

export interface PhoneInputProps extends Omit<InputProps, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** `+380671234567`, or a shorter prefix while the user is typing, or `''`. */
  value: string;
  onChange: (value: string) => void;
}

/** Ukrainian phone field with the `+38 (___) ___ __ __` mask. The value has no formatting. */
export function PhoneInput({ value, onChange, placeholder = '+38 (___) ___ __ __', ...rest }: PhoneInputProps) {
  return (
    <Input
      {...rest}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={placeholder}
      value={formatPhone(nationalPhoneDigits(value))}
      onChange={(e) => {
        const national = nationalPhoneDigits(e.target.value);
        onChange(national ? `+38${national}` : '');
      }}
    />
  );
}
