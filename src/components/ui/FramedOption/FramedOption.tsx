import { useState } from 'react';
import './FramedOption.css';
import optionFrame from '../../../assets/optionFrame.svg';
import optionFrameSelected from '../../../assets/optionFrame_Selected.svg';

interface FramedOptionProps {
  onClick?: () => void;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  selected?: boolean;
  /** Picture inside the frame (png, jpg, gif, webp…). */
  image?: string;
  /** Clip inside the frame, played muted and looped (mp4, webm, mov). Wins over `image`. */
  video?: string;
  /** Accessible name of a tile without text; also shown if the picture or clip fails to load. */
  label?: string;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * iOS autoplays only videos that are muted from the start, and React sets `muted` as a
 * property rather than an attribute, so set both before the first frame loads.
 */
function prepareVideo(element: HTMLVideoElement | null, autoplay: boolean) {
  if (!element) return;
  element.muted = true;
  element.defaultMuted = true;
  element.setAttribute('muted', '');
  if (autoplay) {
    Promise.resolve()
      .then(() => element.play())
      .catch(() => {
        // Autoplay refused (power saving, data saver): the first frame stays.
      });
  }
}

export const FramedOption = ({
  onClick,
  children,
  className = '',
  disabled = false,
  selected = false,
  image,
  video,
  label,
}: FramedOptionProps) => {
  const [mediaFailed, setMediaFailed] = useState(false);
  const showVideo = !!video && !mediaFailed;
  const showImage = !video && !!image && !mediaFailed;
  const hasMedia = showVideo || showImage;
  const text = children || (hasMedia ? null : label);
  const autoplay = !prefersReducedMotion();

  const baseClass =
    `framed-option ${selected ? 'framed-option--selected' : ''} ${disabled ? 'framed-option--disabled' : ''} ${hasMedia ? 'framed-option--with-image' : ''} ${hasMedia && !children ? 'framed-option--media-only' : ''} ${className}`
      .replace(/\s+/g, ' ')
      .trim();

  return (
    <button
      onClick={onClick}
      className={baseClass}
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={!children && label ? label : undefined}
    >
      {showImage && (
        <img src={image} alt="" className="framed-option__image" onError={() => setMediaFailed(true)} />
      )}
      {showVideo && (
        <video
          ref={(element) => prepareVideo(element, autoplay)}
          // `#t=` makes browsers that do not autoplay (reduced motion, iOS low power) draw the first frame.
          src={autoplay ? video : `${video}#t=0.001`}
          className="framed-option__image"
          autoPlay={autoplay}
          loop
          muted
          playsInline
          preload={autoplay ? 'auto' : 'metadata'}
          disablePictureInPicture
          disableRemotePlayback
          controls={false}
          aria-hidden="true"
          tabIndex={-1}
          onError={() => setMediaFailed(true)}
        />
      )}
      <img src={selected ? optionFrameSelected : optionFrame} alt="" className="framed-option__bg" />
      {text && <span className="framed-option__text">{text}</span>}
      {selected && (
        <span className="framed-option__check" aria-hidden="true">
          ✓
        </span>
      )}
    </button>
  );
};

export default FramedOption;
