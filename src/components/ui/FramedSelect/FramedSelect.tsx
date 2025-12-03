import './FramedSelect.css';
import inputFrame from '../../../assets/inputFrame.svg';

interface FramedSelectProps {
  id?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const FramedSelect = ({
  id,
  value,
  onChange,
  required,
  disabled,
  className = '',
  children,
}: FramedSelectProps) => {
  const isPlaceholder = value === '';
  
  return (
    <div className={`framed-select ${className}`.trim()}>
      <img src={inputFrame} alt="" className="framed-select__bg" />
      <select
        id={id}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={`framed-select__field ${isPlaceholder ? 'framed-select__field--placeholder' : ''}`}
      >
        {children}
      </select>
    </div>
  );
};

export default FramedSelect;

