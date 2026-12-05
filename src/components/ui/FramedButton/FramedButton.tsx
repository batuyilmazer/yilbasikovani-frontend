import { Link } from 'react-router-dom';
import './FramedButton.css';
import buttonFrame from '../../../assets/buttonFrame.svg';
import buttonFrameSecondary from '../../../assets/buttonFrame_Secondary.svg';
import buttonFrameRed from '../../../assets/buttonFrame_Red.svg';

const FRAMES = { primary: buttonFrame, secondary: buttonFrameSecondary, danger: buttonFrameRed };

interface FramedButtonProps {
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  id?: string;
  /** danger: the brighter red frame used inside the e-mail verification card */
  variant?: 'primary' | 'secondary' | 'danger';
  /** compact: 250×54 frame for buttons inside cards */
  size?: 'default' | 'compact';
}

export const FramedButton = ({
  to,
  onClick,
  children,
  className = '',
  type = 'button',
  disabled = false,
  id,
  variant = 'primary',
  size = 'default',
}: FramedButtonProps) => {
  const baseClass = [
    'framed-button',
    variant !== 'primary' && `framed-button--${variant}`,
    size === 'compact' && 'framed-button--compact',
    disabled && 'framed-button--disabled',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const frameSrc = FRAMES[variant];

  if (to) {
    return (
      <Link to={to} className={baseClass} id={id}>
        <img src={frameSrc} alt="" className="framed-button__bg" />
        <span className="framed-button__text">{children}</span>
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={baseClass} type={type} disabled={disabled} id={id}>
      <img src={frameSrc} alt="" className="framed-button__bg" />
      <span className="framed-button__text">{children}</span>
    </button>
  );
};

export default FramedButton;
