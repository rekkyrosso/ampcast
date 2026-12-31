import {ShaderToyData} from 'services/visualizer/ampshader/types';
import image from './image.frag';

const lowFrequencyFlow: ShaderToyData = {
    id: 'MtKSRc',
    name: '♫ Low Frequency Flow by patu',
    config: {
        Image: {
            code: image,
            iChannel0: 'music',
        },
    },
};

export default lowFrequencyFlow;
