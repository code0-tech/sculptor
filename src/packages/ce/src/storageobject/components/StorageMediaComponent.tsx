import React from "react"
import {Button, Flex, Icon, Input, Text} from "@code0-tech/pictor"

interface Props {
    kind: "audio" | "video"
    src: string
    onError: () => void
}

export const StorageMediaComponent: React.FC<Props> = ({kind, src, onError}) => {
    const media = React.useRef<HTMLVideoElement>(null)
    const [playing, setPlaying] = React.useState(false)
    const [position, setPosition] = React.useState(0)
    const [duration, setDuration] = React.useState(0)
    const toggle = React.useCallback(() => {
        if (media.current?.paused) return void media.current.play().catch(onError)
        media.current?.pause()
    }, [onError])
    const time = React.useCallback((seconds: number) =>
        `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`, [])

    return <Flex w="100%" h="100%" mih="0" miw="0" align="center" justify="center"
        style={{flexDirection: "column", gap: ".75rem"}}>
        {kind === "audio" && <Icon icon="music" size={48}/>}
        <video playsInline hidden={kind === "audio"} ref={media} src={src} onError={onError}
            style={{minHeight: 0, width: "100%", flex: 1, objectFit: "contain"}}
            onDurationChange={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
            onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}/>
        <Flex align="center" w="100%" maw="40rem" style={{gap: ".5rem", flexShrink: 0}}>
            <Button onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                <Icon icon={playing ? "player-pause" : "player-play"} size={16}/>
            </Button>
            <Input type="range" min={0} max={duration} value={position} step={.1} disabled={!duration}
                aria-label="Playback position" wrapperComponent={{flex: 1, miw: "0"}}
                onChange={event => {
                    const seconds = event.currentTarget.valueAsNumber
                    setPosition(seconds)
                    if (media.current) media.current.currentTime = seconds
                }}/>
            <Text size="sm" flex="none">{time(position)} / {time(duration)}</Text>
        </Flex>
    </Flex>
}
