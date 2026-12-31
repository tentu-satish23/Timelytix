import { useState } from 'react';

interface ClassroomBackdropProps {
  variant?: 'hero' | 'subtle';
}

const BACKGROUND_IMAGE_SRC =
  '/assets/aistudio/Modern_Classroom_with_Schedulix_AI_2132d509.png';

export function ClassroomBackdrop({
  variant = 'hero',
}: ClassroomBackdropProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (variant === 'subtle') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-slate-50"
      >
        {!imageFailed && (
          <img
            src={BACKGROUND_IMAGE_SRC}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center opacity-20 saturate-90"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50/85 via-slate-50/82 to-slate-100/90" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-slate-900"
    >
      {!imageFailed ? (
        <img
          src={BACKGROUND_IMAGE_SRC}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/50 via-slate-950/28 to-slate-950/45" />
    </div>
  );
}
