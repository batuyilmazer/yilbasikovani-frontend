import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FramedOption from '../../components/ui/FramedOption/FramedOption';
import { findOptionFile, mediaKind, mediaOptions } from './optionMedia';

describe('mediaKind', () => {
  it.each([
    ['/assets/1-a1b2c3.png', 'image'],
    ['/assets/2-a1b2c3.GIF', 'image'],
    ['/assets/3.jpeg?v=2', 'image'],
    ['/assets/4.webp', 'image'],
    ['/assets/5-a1b2c3.mp4', 'video'],
    ['/assets/6.webm#t=1', 'video'],
    ['/assets/7.MOV', 'video'],
    ['data:image/gif;base64,R0lGOD', 'image'],
    ['data:video/mp4;base64,AAAA', 'video'],
  ])('%s → %s', (src, kind) => {
    expect(mediaKind(src)).toBe(kind);
  });

  it('does not guess unknown files', () => {
    expect(mediaKind('/assets/notes.txt')).toBeUndefined();
    expect(mediaKind('data:text/plain,hi')).toBeUndefined();
  });
});

describe('mediaOptions', () => {
  const files = {
    '../../assets/hamamBocegi/1.gif': '/assets/1-aaa.gif',
    '../../assets/hamamBocegi/2.mp4': '/assets/2-bbb.mp4',
    '../../assets/hamamBocegi/3.png': '/assets/3-ccc.png',
    '../../assets/hamamBocegi/12.png': '/assets/12-ddd.png',
  };

  it('finds a file by option number, not by prefix', () => {
    expect(findOptionFile(files, 1)).toBe('/assets/1-aaa.gif');
    expect(findOptionFile(files, 12)).toBe('/assets/12-ddd.png');
    expect(findOptionFile(files, 4)).toBeUndefined();
  });

  it('uses a file when there is one and the label otherwise', () => {
    expect(mediaOptions(['Video 1', 'Video 2', 'Video 3', 'Video 4'], files)).toEqual([
      { media: '/assets/1-aaa.gif', label: 'Video 1' },
      { media: '/assets/2-bbb.mp4', label: 'Video 2' },
      { media: '/assets/3-ccc.png', label: 'Video 3' },
      'Video 4',
    ]);
  });
});

describe('FramedOption with media', () => {
  it('plays a video muted and inline, named by its label', () => {
    const { container } = render(<FramedOption video="/assets/2.mp4" label="Video 2" />);
    const video = container.querySelector('video')!;
    expect(video).toHaveAttribute('src', '/assets/2.mp4');
    expect(video).toHaveAttribute('muted');
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('loop');
    expect(screen.getByRole('button', { name: 'Video 2' })).toBeInTheDocument();
    expect(screen.queryByText('Video 2')).not.toBeInTheDocument();
  });

  it('shows an image or gif without the label text', () => {
    const { container } = render(<FramedOption image="/assets/1.gif" label="Video 1" />);
    expect(container.querySelector('.framed-option__image')).toHaveAttribute('src', '/assets/1.gif');
    expect(screen.queryByText('Video 1')).not.toBeInTheDocument();
  });

  it('falls back to the label when the file cannot be loaded', () => {
    const { container } = render(<FramedOption video="/assets/missing.mp4" label="Video 3" />);
    fireEvent.error(container.querySelector('video')!);
    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(screen.getByText('Video 3')).toBeInTheDocument();
  });
});
