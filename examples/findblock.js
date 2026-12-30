/**
 * Set up your bot as you normally would
 */
const mineflayer = require('mineflayer')
const { pathfinder } = require('mineflayer-pathfinder')

if (process.argv.length < 4 || process.argv.length > 6) {
  console.log('Usage : node findblock.js <host> <port> [<name>] [<password>]')
  process.exit(1)
}

const bot = mineflayer.createBot({
  host: process.argv[2],
  port: parseInt(process.argv[3]),
  username: process.argv[4] ? process.argv[4] : 'statemachine_bot',
  password: process.argv[5]
})

bot.loadPlugin(pathfinder)

const {
  StateTransition,
  BotStateMachine,
  BehaviorIdle,
  BehaviorFindBlock,
  BehaviorMoveTo,
  BehaviorMineBlock,
  NestedStateMachine
} = require('mineflayer-statemachine')

bot.once('spawn', () => {
  const mcData = require('minecraft-data')(bot.version)
  const targets = {}

  const idleState = new BehaviorIdle()
  const findBlockState = new BehaviorFindBlock(bot, targets)
  findBlockState.blocks = [mcData.blocksByName.oak_log.id]
  findBlockState.maxDistance = 32
  findBlockState.preventXRay = true

  const moveToBlockState = new BehaviorMoveTo(bot, targets)
  moveToBlockState.distance = 3

  const mineBlockState = new BehaviorMineBlock(bot, targets)

  const transitions = [
    new StateTransition({
      parent: idleState,
      child: findBlockState,
      name: 'chat: mine'
    }),

    new StateTransition({
      parent: findBlockState,
      child: moveToBlockState,
      shouldTransition: () => targets.position != null
    }),

    new StateTransition({
      parent: findBlockState,
      child: idleState,
      shouldTransition: () => targets.position == null,
      onTransition: () => bot.chat('No matching block found nearby.')
    }),

    new StateTransition({
      parent: moveToBlockState,
      child: mineBlockState,
      shouldTransition: () => moveToBlockState.isFinished()
    }),

    new StateTransition({
      parent: mineBlockState,
      child: idleState,
      shouldTransition: () => mineBlockState.isFinished(),
      onTransition: () => bot.chat('Finished mining block.')
    })
  ]

  bot.on('chat', (username, message) => {
    if (username === bot.username) return
    if (message === 'mine') { transitions[0].trigger() }
  })

  const rootLayer = new NestedStateMachine(transitions, idleState)
  const stateMachine = new BotStateMachine(bot, rootLayer)
  console.log(`Started findblock state machine with ${stateMachine.states.length} states`)
})
