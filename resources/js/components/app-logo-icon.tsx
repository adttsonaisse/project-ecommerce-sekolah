import type { ImgHTMLAttributes } from 'react';

export default function AppLogoIcon({
    width = 36,
    height = 36,
    alt = 'EduCart',
    ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img
            {...props}
            src="/educart.png"
            width={width}
            height={height}
            alt={alt}
            draggable={false}
        />
    );
}
