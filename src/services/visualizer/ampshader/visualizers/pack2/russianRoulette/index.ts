import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const russianRoulette: ShaderToyData = {
    id: 'MfG3Ry',
    name: 'Russian Roulette (Audio Viz) by orblivius',
    config: {
        Image: {
            code: image,
            iChannel1: 'music',
        },
    },
};

export default russianRoulette;
