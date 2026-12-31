import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const spectralizer: ShaderToyData = {
    id: 'wXscWN',
    name: '🎵🔥<<< SPECTRALIZER >>>🔥🎵 by chronos',
    opaque: true,
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
            // iChannel1: 'texture/blue-noise', // 4MB.
        },
    },
};

export default spectralizer;
