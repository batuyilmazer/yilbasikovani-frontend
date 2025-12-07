import './FramedOption.css';
import optionFrame from '../../../assets/optionFrame.svg';

interface FramedOptionProps {
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  selected?: boolean;
  image?: string; // Optional image URL
}

export const FramedOption = ({
  onClick,
  children,
  className = '',
  disabled = false,
  selected = false,
  image,
}: FramedOptionProps) => {
  const baseClass = `framed-option ${selected ? 'framed-option--selected' : ''} ${disabled ? 'framed-option--disabled' : ''} ${image ? 'framed-option--with-image' : ''} ${className}`.trim();

  return (
    <button onClick={onClick} className={baseClass} type="button" disabled={disabled}>
      {image && (
        <img src={image} alt="" className="framed-option__image" />
      )}
      <img src={optionFrame} alt="" className="framed-option__bg" />
      {children && (
        <span className="framed-option__text">{children}</span>
      )}
    </button>
  );
};

export default FramedOption;

