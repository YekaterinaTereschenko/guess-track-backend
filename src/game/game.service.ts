import { Injectable } from '@nestjs/common'
import { RoomsService } from '../rooms/rooms.service.js'
import { getTracksByGenre } from './tracks.js'
import { buildQuestions } from './build-questions.js'
import type { Room } from '../rooms/room.types.js'
import type { PlayerScore } from './game.types.js'

export const ROUND_TIME = 30_000
export const RESULT_PAUSE = 5_000

@Injectable()
export class GameService {
    constructor(private readonly roomsService: RoomsService) { }

    async startGame(code: string, playerId: string, genre: string, rounds: number): Promise<Room> {
        const room = this.roomsService.getRoom(code)

        if (!room) throw new Error('Комната не найдена')
        if (room.hostId !== playerId) throw new Error('Начать игру может только хост')
        if (room.status !== 'lobby') throw new Error('Игра уже идёт')
        if (![5, 10, 15].includes(rounds)) throw new Error('Неверное количество раундов')

        const tracks = await getTracksByGenre(genre)
        const questions = buildQuestions(tracks, rounds)
        if (questions.length === 0) throw new Error('Не удалось собрать вопросы')

        const scores: Record<string, PlayerScore> = {}
        for (const player of room.players) {
            scores[player.id] = { correct: 0, score: 0, streak: 0 }
        }

        room.status = 'playing'
        room.game = {
            questions,
            round: 0,
            roundEndsAt: Date.now() + ROUND_TIME,
            answers: {},
            roundPoints: {},
            scores,
        }

        return room
    }

    getPublicRound(room: Room) {
        const game = room.game!
        const question = game.questions[game.round]

        return {
            round: game.round,
            totalRounds: game.questions.length,
            roundEndsAt: game.roundEndsAt,
            previewUrl: question.correct.previewUrl,
            options: question.options.map((track) => ({
                trackId: track.trackId,
                trackName: track.trackName,
                artistName: track.artistName,
            })),
        }
    }

    getMultiplier(streak: number) {
        if (streak >= 5) return 2
        if (streak >= 3) return 1.5
        return 1
    }

    submitAnswer(code: string, playerId: string, trackId: number) {
        const room = this.roomsService.getRoom(code)
        if (!room) throw new Error('Комната не найдена')
        if (room.status !== 'playing') throw new Error('Сейчас нельзя отвечать')

        const game = room.game
        if (!game) throw new Error('Игра не найдена')

        if (playerId in game.answers) throw new Error('Вы уже ответили')
        if (Date.now() >= game.roundEndsAt) throw new Error('Время вышло')

        const playerScore = game.scores[playerId]
        if (!playerScore) throw new Error('Вы не участвуете в игре')

        game.answers[playerId] = trackId
        const isCorrect = game.questions[game.round].correct.trackId === trackId

        if (isCorrect) {
            const newStreak = playerScore.streak + 1
            const timeLeft = game.roundEndsAt - Date.now()
            const speedBonus = Math.round((timeLeft / ROUND_TIME) * 50)
            const points = Math.round((100 + speedBonus) * this.getMultiplier(newStreak))

            playerScore.score += points
            playerScore.correct += 1
            playerScore.streak = newStreak
            game.roundPoints[playerId] = points
        } else {
            playerScore.streak = 0
        }

        const allAnswered = room.players.every((player) => player.id in game.answers)

        return { room, allAnswered }

    }

    endRound(code: string) {
        const room = this.roomsService.getRoom(code)
        if (!room || room.status !== 'playing' || !room.game) return null

        const game = room.game

        for (const player of room.players) {
            if (!(player.id in game.answers)) {
                game.answers[player.id] = null
                if (game.scores[player.id]) game.scores[player.id].streak = 0
            }
        }

        room.status = 'result'

        const correct = game.questions[game.round].correct

        return {
            room,
            result: {
                round: game.round,
                correct: {
                    trackId: correct.trackId,
                    trackName: correct.trackName,
                    artistName: correct.artistName,
                },
                answers: game.answers,
                roundPoints: game.roundPoints,
                scores: this.getScoreboard(room),
            },
        }
    }

    nextRound(code: string) {
        const room = this.roomsService.getRoom(code)
        if (!room || room.status !== 'result' || !room.game) return null

        const game = room.game

        if (game.round + 1 >= game.questions.length) {
            room.status = 'finished'
            return room
        }

        game.round += 1
        game.answers = {}
        game.roundPoints = {}
        game.roundEndsAt = Date.now() + ROUND_TIME
        room.status = 'playing'

        return room
    }

    restartGame(code: string, playerId: string) {
        const room = this.roomsService.getRoom(code)
        if (!room || room.status !== 'finished' || room.hostId !== playerId) return null

        room.status = 'lobby'
        delete room.game
        return room
    }

    getScoreboard(room: Room) {
        const game = room.game!

        return room.players
            .map((player) => ({
                id: player.id,
                nickname: player.nickname,
                avatar: player.avatar,
                score: game.scores[player.id]?.score ?? 0,
                streak: game.scores[player.id]?.streak ?? 0,
                correct: game.scores[player.id]?.correct ?? 0
            }))
            .sort((a, b) => b.score - a.score)
    }
}