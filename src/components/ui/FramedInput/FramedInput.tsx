import type { InputHTMLAttributes } from 'react';
import './FramedInput.css';
import inputFrame from '../../../assets/inputFrame.svg';

interface FramedInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange'
> {
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Text input drawn inside the hand-drawn frame. Any other input attribute
 * (autoComplete, inputMode, aria-*, ...) is passed through to the <input>;
 * `className` styles the wrapper.
 */
export const FramedInput = ({ type = 'text', className = '', ...inputProps }: FramedInputProps) => {
  return (
    <div className={`framed-input ${className}`.trim()}>
      <img src={inputFrame} alt="" className="framed-input__bg" />
      <input type={type} {...inputProps} className="framed-input__field" />
    </div>
  );
};

export default FramedInput;
