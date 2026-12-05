import './FramedCheckbox.css';
import frameCheckbox from '../../../assets/frameCheckbox.svg';
import { onActivationKey } from '../../../utils/a11y';

interface FramedCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export const FramedCheckbox = ({
  checked,
  onChange,
  disabled = false,
  className = '',
  id,
}: FramedCheckboxProps) => {
  const baseClass =
    `framed-checkbox ${checked ? 'framed-checkbox--checked' : ''} ${disabled ? 'framed-checkbox--disabled' : ''} ${className}`.trim();

  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  return (
    <div
      className={baseClass}
      onClick={handleClick}
      onKeyDown={onActivationKey(handleClick)}
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      id={id}
    >
      <img src={frameCheckbox} alt="" className="framed-checkbox__bg" />
      {checked && (
        <svg
          className="framed-checkbox__checkmark"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M5 12L10 17L20 7"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};

export default FramedCheckbox;
