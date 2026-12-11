import { shuffle } from './quiz.js';

const assets = new URL('../assets/', import.meta.url);

async function shader(name) {
    const response = await fetch(new URL(`glsl/index.${name}`, assets));
    if (!response.ok) throw new Error('Shader unavailable');
    return response.text();
}

export async function startBackdrop(container) {
    if (document.readyState !== 'complete') {
        await new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
    }
    if (!globalThis.PIXI) {
        console.warn('The background shader could not start because PixiJS did not load.');
        return;
    }

    const { Application, Filter, GlProgram, Sprite, Texture } = globalThis.PIXI;
    const app = new Application();
    try {
        const [vertex, fragment] = await Promise.all([shader('vert'), shader('frag')]);
        await app.init({ resizeTo: window, preference: 'webgl' });
        const sprite = Sprite.from(Texture.EMPTY);
        function fit() {
            sprite.width = app.screen.width;
            sprite.height = app.screen.height;
        }
        fit();
        app.renderer.on('resize', fit);
        app.stage.addChild(sprite);
        const filter = new Filter({
            glProgram: new GlProgram({ vertex, fragment }),
            resources: { timeUniforms: { uTime: { value: 0, type: 'f32' } } },
        });
        app.stage.filters = [filter];
        app.ticker.add(ticker => { filter.resources.timeUniforms.uniforms.uTime += 0.04 * ticker.deltaTime; });
        container.append(app.canvas);
        return visible => { if (visible) app.start(); else app.stop(); };
    } catch (error) {
        console.warn('The background shader could not start.', error);
        if (app.renderer) app.destroy(true, { children: true });
    }
}

export function createAudio(initialMute) {
    let muted = initialMute;
    let music;
    let failures = [];
    const clips = new Map();

    function clip(file, volume) {
        if (!clips.has(file)) {
            const audio = new Audio(new URL(`snd/${file}`, assets));
            audio.volume = volume;
            clips.set(file, audio);
        }
        return clips.get(file);
    }

    function stop() {
        if (!music) return;
        music.pause();
        music.currentTime = 0;
        music = undefined;
    }

    return {
        setMuted(value) {
            muted = value;
            if (music) music.muted = value;
            if (muted) for (const sound of clips.values()) if (sound !== music) sound.pause();
        },
        prepare(track) {
            stop();
            music = clip(`mus${track}.ogg`, track < 3 ? 0.5 : 0.7);
            music.muted = true;
            music.loop = true;
            music.play().catch(() => {});
        },
        start() {
            if (!music) return;
            music.currentTime = 0;
            music.muted = muted;
            music.play().catch(() => {});
        },
        stop,
        effect(name) {
            if (muted) return;
            if (name === 'fail') {
                if (!failures.length) failures = shuffle(Array.from({ length: 14 }, (_, index) => index + 1));
                name = `fail${failures.pop()}`;
            }
            const sound = clip(`${name}.mp3`, 0.5);
            sound.currentTime = 0;
            sound.play().catch(() => {});
        },
    };
}
