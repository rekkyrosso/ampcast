import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const seifertGlint: ShaderToyData = {
    id: 'f3tXz7',
    name: 'Seifert Glint by OneHung',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default seifertGlint;
