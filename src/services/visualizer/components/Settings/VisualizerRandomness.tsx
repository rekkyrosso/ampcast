import React, {useCallback, useEffect, useId, useState} from 'react';
import VisualizerProviderId from 'types/VisualizerProviderId';
import visualizerSettings from 'services/visualizer/visualizerSettings';
import usePrevious from 'hooks/usePrevious';
import useVisualizerRandomness, {Weighting} from './useVisualizerRandomness';
import './VisualizerRandomness.scss';

export default function VisualizerRandomness() {
    const {weightings} = useVisualizerRandomness();

    const handleRandomnessChange = useCallback((weightings: readonly Weighting[]) => {
        const randomness: Record<string, number> = {};
        for (const weighting of weightings) {
            randomness[weighting.id] = weighting.value;
        }
        visualizerSettings.randomness = randomness as Record<VisualizerProviderId, number>;
    }, []);

    return (
        <fieldset className="visualizer-randomness">
            <legend>Randomness</legend>
            <VisualizerWeightings weightings={weightings} onChange={handleRandomnessChange} />
        </fieldset>
    );
}

interface VisualizerWeightingsProps {
    hidden?: boolean;
    weightings: readonly Weighting[];
    onChange: (weightings: readonly Weighting[]) => void;
}

function VisualizerWeightings({
    weightings: originalWeightings,
    hidden,
    onChange,
}: VisualizerWeightingsProps) {
    const id = useId();
    const [weightings, setWeightings] = useState(originalWeightings);
    const prevWeightings = usePrevious(weightings);
    const total = weightings.reduce((total, weighting) => total + weighting.value, 0);
    const relativeValues = weightings.map((weighting) =>
        total ? Math.round(100 * (weighting.value / total)) : 0
    );

    useEffect(() => {
        if (prevWeightings && weightings !== prevWeightings) {
            onChange(weightings);
        }
    }, [weightings, prevWeightings, onChange]);

    return (
        <div className="weightings table-layout" hidden={hidden}>
            {weightings.map((weighting, index) => (
                <p
                    className={`${weighting.disabled ? 'disabled' : ''} ${
                        weighting.value === 0 ? 'is-zero' : ''
                    }`}
                    hidden={weighting.hidden}
                    key={weighting.id}
                >
                    <label htmlFor={`${id}-${weighting.id}`}>{weighting.label}:</label>
                    <input
                        id={`${id}-${weighting.id}`}
                        name={weighting.id}
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        defaultValue={weighting.value}
                        disabled={weighting.disabled}
                        onChange={(e) =>
                            setWeightings?.((weightings) =>
                                weightings.map((weighting) =>
                                    weighting.id === e.target.name
                                        ? {...weighting, value: e.target.valueAsNumber}
                                        : weighting
                                )
                            )
                        }
                    />
                    <span className="relative-weight">{relativeValues[index]}%</span>
                </p>
            ))}
        </div>
    );
}
