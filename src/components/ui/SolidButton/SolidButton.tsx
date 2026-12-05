import { Link } from 'react-router-dom';
import './SolidButton.css';

type Variant = 'outline' | 'primary' | 'danger';

interface SolidButtonProps {
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  variant?: Variant;
  /** Stretches the button to its container's width. */
  block?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
}

/**
 * Flat rounded button with a Blackhood label: the secondary-action style of the redesign
 * (profile, settings, confirmations). FramedButton stays for the hero actions.
 */
export const SolidButton = ({
  to,
  onClick,
  children,
  variant = 'outline',
  block = false,
  className = '',
  type = 'button',
  disabled = false,
}: SolidButtonProps) => {
  const classes = ['solid-button', `solid-button--${variant}`, block && 'solid-button--block', className]
    .filter(Boolean)
    .join(' ');

  if (to && !disabled) {
    return (
      <Link to={to} className={classes} onClick={onClick}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
};

export default SolidButton;
