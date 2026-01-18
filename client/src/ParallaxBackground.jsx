import { useState, useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

const ParallaxBackground = ({ bgImage, intensity = 1 }) => {
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMouseMove = (e) => {
            // Normalize mouse position from -1 to 1
            const x = (e.clientX / window.innerWidth) * 2 - 1;
            const y = (e.clientY / window.innerHeight) * 2 - 1;
            setMousePosition({ x, y });
        };

        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    // Spring animations for smooth movement
    const xSpring = useSpring(0, { stiffness: 50, damping: 20 });
    const ySpring = useSpring(0, { stiffness: 50, damping: 20 });

    useEffect(() => {
        xSpring.set(mousePosition.x);
        ySpring.set(mousePosition.y);
    }, [mousePosition, xSpring, ySpring]);

    // Transform spring values to pixel shifts
    // Layer 1 (Furthest): Moves little
    const layer1X = useTransform(xSpring, [-1, 1], [-10 * intensity, 10 * intensity]);
    const layer1Y = useTransform(ySpring, [-1, 1], [-10 * intensity, 10 * intensity]);

    // Layer 2 (Overlay/Dust): Moves more
    const layer2X = useTransform(xSpring, [-1, 1], [30 * intensity, -30 * intensity]); // Reverse direction for parallax
    const layer2Y = useTransform(ySpring, [-1, 1], [30 * intensity, -30 * intensity]);

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: -1, overflow: 'hidden' }}>
            {/* Main Background Image */}
            <motion.div
                style={{
                    x: layer1X,
                    y: layer1Y,
                    scale: 1.1, // Scale up to prevent edges showing on move
                    width: '100%',
                    height: '100%',
                    backgroundImage: `url(${bgImage})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'brightness(0.6)'
                }}
            />

            {/* Vignette Overlay (Static) */}
            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'radial-gradient(circle at center, transparent 0%, rgba(0,0,0,0.8) 100%)' }} />

            {/* Ambient Floating Dust (Interactive) */}
            <motion.div
                style={{
                    x: layer2X,
                    y: layer2Y,
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    backgroundImage: 'url("https://www.transparenttextures.com/patterns/stardust.png")', // Subtle texture pattern
                    opacity: 0.3,
                    blendMode: 'overlay'
                }}
            />
        </div>
    );
};

export default ParallaxBackground;
