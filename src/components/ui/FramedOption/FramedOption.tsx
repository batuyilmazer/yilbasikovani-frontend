import './FramedOption.css';
import optionFrame from '../../../assets/optionFrame.svg';

interface FramedOptionProps {
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  selected?: boolean;
}

export const FramedOption = ({
  onClick,
  children,
  className = '',
  disabled = false,
  selected = false,
}: FramedOptionProps) => {
  const baseClass = `framed-option ${selected ? 'framed-option--selected' : ''} ${disabled ? 'framed-option--disabled' : ''} ${className}`.trim();

  return (
    <button onClick={onClick} className={baseClass} type="button" disabled={disabled}>
      <img src={optionFrame} alt="" className="framed-option__bg" />
      <span className="framed-option__text">{children}</span>
    </button>
  );
};

export default FramedOption;

