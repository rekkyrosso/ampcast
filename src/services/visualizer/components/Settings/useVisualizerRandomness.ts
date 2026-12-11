import VisualizerProviderId from 'types/VisualizerProviderId';
import {getVisualizerProvider} from 'services/visualizer/visualizerProviders';
import visualizerSettings from 'services/visualizer/visualizerSettings';
import {exists} from 'utils';

export interface Weighting {
    readonly id: VisualizerProviderId;
    readonly label: string;
    readonly value: number;
    readonly disabled: boolean;
    readonly hidden: boolean;
}

export default function useVisualizerRandomness(): {
    weightings: readonly Weighting[];
} {
    return {
        weightings: getWeightings(),
    };
}

function getWeightings(): readonly Weighting[] {
    const randomness = visualizerSettings.randomness;
    const providerIds = Object.keys(randomness) as VisualizerProviderId[];
    return providerIds
        .map((id) => getVisualizerProvider(id))
        .filter(exists)
        .map((provider) => {
            const id = provider.id;
            const label = provider?.shortName || provider?.name || id;
            const value = randomness[id];
            const hidden = id === 'none';
            const disabled = false;
            return {id, label, value, disabled, hidden};
        })
        .sort((a, b) => a.id.localeCompare(b.id));
}
