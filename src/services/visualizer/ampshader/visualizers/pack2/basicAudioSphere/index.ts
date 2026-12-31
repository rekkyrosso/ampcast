import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const basicAudioSphere: ShaderToyData = {
    id: 'XfKSzz',
    name: 'Basic Audio Sphere by aplysiida',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default basicAudioSphere;
