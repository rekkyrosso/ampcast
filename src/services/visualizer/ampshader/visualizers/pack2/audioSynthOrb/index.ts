import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const audioSynthOrb: ShaderToyData = {
    id: 'Mss3DS',
    name: 'Audio Synth Orb by mplanck',
    config: {
        Image: {
            code: image,
            iChannel0: 'cubemap/forest-blurred?filter=linear',
            iChannel1: 'music',
        },
    },
};

export default audioSynthOrb;
