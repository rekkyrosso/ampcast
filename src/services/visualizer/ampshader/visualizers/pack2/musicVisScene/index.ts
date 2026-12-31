import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const musicVisScene: ShaderToyData = {
    id: 'XdGfD3',
    name: 'Music Vis Scene by TekF',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel3: 'BufferA',
        },
        Image: {
            code: image,
            iChannel3: 'BufferA',
        },
    },
};

export default musicVisScene;
