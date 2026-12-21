import {ShaderToyData} from 'services/visualizer/ampshader/types';
import buffer_a from './buffer_a.frag';
import image from './image.frag';

const gemmariumByJae: ShaderToyData = {
    id: 'tXVyRc',
    name: 'Gemmarium by Jae [Made Reactive] by PAEz',
    config: {
        BufferA: {
            code: buffer_a,
            iChannel0: 'music',
            iChannel1: 'BufferA',
        },
        Image: {
            code: image,
            iChannel0: 'BufferA',
        },
    },
};

export default gemmariumByJae;
