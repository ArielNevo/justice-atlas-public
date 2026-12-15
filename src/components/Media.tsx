import type { ImgHTMLAttributes } from 'react';

/** כתובת לקובץ מדיה ציבורי (דיוקן מצויר, סרטון, קריינות) */
export const mediaUrl = (path: string) => `${import.meta.env.BASE_URL}media/${path}`;

export function MediaImg({ path, ...rest }: { path: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  return <img src={mediaUrl(path)} loading="lazy" decoding="async" {...rest} />;
}
