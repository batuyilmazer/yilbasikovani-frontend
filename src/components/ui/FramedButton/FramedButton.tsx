import { Link } from 'react-router-dom';
import './FramedButton.css';
import buttonFrame from '../../../assets/buttonFrame.svg';

interface FramedButtonProps {
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  id?: string;
}

export const FramedButton = ({ to, onClick, children, className = '', type = 'button', disabled = false, id }: FramedButtonProps) => {
  const baseClass = `framed-button ${disabled ? 'framed-button--disabled' : ''} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={baseClass} id={id}>
        <img src={buttonFrame} alt="" className="framed-button__bg" />
        <span className="framed-button__text">{children}</span>
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={baseClass} type={type} disabled={disabled} id={id}>
      <img src={buttonFrame} alt="" className="framed-button__bg" />
      <span className="framed-button__text">{children}</span>
    </button>
  );
};

export default FramedButton;

