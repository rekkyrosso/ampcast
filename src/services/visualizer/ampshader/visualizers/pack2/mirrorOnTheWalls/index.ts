import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const mirrorOnTheWalls: ShaderToyData = {
    id: 'fXd3DN',
    name: 'Mirror on the walls? (audio) by dathor',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'BufferA',
            iChannel1: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default mirrorOnTheWalls;
