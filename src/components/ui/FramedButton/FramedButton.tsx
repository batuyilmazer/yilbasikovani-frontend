import { Link } from 'react-router-dom';
import './FramedButton.css';
import buttonFrame from '../../../assets/buttonFrame.svg';
import buttonFrameSecondary from '../../../assets/buttonFrame_Secondary.svg';

interface FramedButtonProps {
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  id?: string;
  variant?: 'primary' | 'secondary';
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
}: FramedButtonProps) => {
  const variantClass = variant === 'secondary' ? 'framed-button--secondary' : '';
  const baseClass =
    `framed-button ${variantClass} ${disabled ? 'framed-button--disabled' : ''} ${className}`.trim();
  const frameSrc = variant === 'secondary' ? buttonFrameSecondary : buttonFrame;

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
