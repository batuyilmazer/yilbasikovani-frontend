import './FramedInput.css';
import inputFrame from '../../../assets/inputFrame.svg';

interface FramedInputProps {
  type?: 'text' | 'email' | 'password';
  id?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  minLength?: number;
  maxLength?: number;
  className?: string;
  name?: string;
  autoFocus?: boolean;
}

export const FramedInput = ({
  type = 'text',
  id,
  value,
  onChange,
  placeholder,
  required,
  disabled,
  minLength,
  maxLength,
  className = '',
  name,
  autoFocus,
}: FramedInputProps) => {
  return (
    <div className={`framed-input ${className}`.trim()}>
      <img src={inputFrame} alt="" className="framed-input__bg" />
      <input
        type={type}
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoFocus={autoFocus}
        minLength={minLength}
        maxLength={maxLength}
        className="framed-input__field"
      />
    </div>
  );
};

export default FramedInput;

