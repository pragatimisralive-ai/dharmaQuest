import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useSpring } from 'framer-motion';

const DivineAura = () => {
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    useEffect(() => {
        const handleMove = (e) => {
            setMousePos({ x: e.clientX, y: e.clientY });
        };
        window.addEventListener('mousemove', handleMove);
        return () => window.removeEventListener('mousemove', handleMove);
    }, []);

    // Smooth cursor follow
    const springX = useSpring(mousePos.x, { stiffness: 150, damping: 20 });
    const springY = useSpring(mousePos.y, { stiffness: 150, damping: 20 });

    useEffect(() => {
        springX.set(mousePos.x);
        springY.set(mousePos.y);
    }, [mousePos, springX, springY]);

    return (
        <motion.div
            style={{
                position: 'fixed',
                left: -15,
                top: -15,
                width: 30,
                height: 30,
                borderRadius: '50%',
                backgroundColor: 'rgba(255, 215, 0, 0.4)',
                filter: 'blur(10px)',
                pointerEvents: 'none',
                zIndex: 9999,
                x: springX,
                y: springY,
                boxShadow: '0 0 20px 5px rgba(255, 215, 0, 0.3)',
            }}
        />
    );
};

const ChakraRipple = () => {
    const [ripples, setRipples] = useState([]);

    useEffect(() => {
        const handleClick = (e) => {
            const id = Date.now();
            setRipples((prev) => [...prev, { id, x: e.clientX, y: e.clientY }]);
            setTimeout(() => {
                setRipples((prev) => prev.filter((r) => r.id !== id));
            }, 1000);
        };
        window.addEventListener('mousedown', handleClick);
        return () => window.removeEventListener('mousedown', handleClick);
    }, []);

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9998 }}>
            <AnimatePresence>
                {ripples.map((r) => (
                    <motion.div
                        key={r.id}
                        initial={{ scale: 0, opacity: 0.8 }}
                        animate={{ scale: 4, opacity: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        style={{
                            position: 'absolute',
                            left: r.x - 20,
                            top: r.y - 20,
                            width: 40,
                            height: 40,
                            border: '2px solid var(--gold-primary)',
                            borderRadius: '50%',
                            backgroundImage: 'url("https://www.transparenttextures.com/patterns/simple-dashed.png")', // Placeholder for chakra pattern feel
                        }}
                    />
                ))}
            </AnimatePresence>
        </div>
    );
};

const FloatingStructures = ({ isMobile }) => {
    // Floating islands/temple silhouettes
    const structures = [
        { id: 1, symbol: '⛩️', x: '10vw', y: '20vh', size: isMobile ? '3rem' : '5rem', delay: 0, speed: 1.5 },
        { id: 2, symbol: '⛰️', x: '80vw', y: '15vh', size: isMobile ? '5rem' : '8rem', delay: 1, speed: 2 },
        // Remove some structures on mobile for better performance
    ];

    if (!isMobile) {
        structures.push(
            { id: 3, symbol: '☁️', x: '40vw', y: '10vh', size: '4rem', delay: 2, speed: 1.2 },
            { id: 4, symbol: '🛕', x: '70vw', y: '60vh', size: '6rem', delay: 0.5, speed: 1.8 }
        );
    }

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: -1 }}>
            {structures.map((s) => (
                <motion.div
                    key={s.id}
                    initial={{ y: 0 }}
                    animate={{ y: [0, -20, 0] }}
                    transition={{ duration: 4 / s.speed, repeat: Infinity, ease: "easeInOut", delay: s.delay }}
                    style={{
                        position: 'absolute',
                        left: s.x,
                        top: s.y,
                        fontSize: s.size,
                        opacity: isMobile ? 0.1 : 0.2, // Lower opacity on mobile
                        filter: 'blur(2px) sepia(1) saturate(2) hue-rotate(30deg)',
                        pointerEvents: 'none',
                    }}
                >
                    {s.symbol}
                </motion.div>
            ))}
        </div>
    );
};

const DivineElements = () => {
    const [isTouch, setIsTouch] = useState(false);

    useEffect(() => {
        setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
    }, []);

    return (
        <>
            {!isTouch && <DivineAura />}
            <ChakraRipple />
            <FloatingStructures isMobile={isTouch} />
        </>
    );
};

export default DivineElements;
