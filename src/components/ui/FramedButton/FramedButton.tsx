import { Link } from 'react-router-dom';
import './FramedButton.css';
import buttonFrame from '../../../assets/buttonFrame.svg';

interface FramedButtonProps {
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

export const FramedButton = ({ to, onClick, children, className = '' }: FramedButtonProps) => {
  const baseClass = `framed-button ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={baseClass}>
        <img src={buttonFrame} alt="" className="framed-button__bg" />
        <span className="framed-button__text">{children}</span>
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={baseClass} type="button">
      <img src={buttonFrame} alt="" className="framed-button__bg" />
      <span className="framed-button__text">{children}</span>
    </button>
  );
};

export default FramedButton;

