import { init as initCommands } from './commands'
import { handleConfigChanged } from './lx/manager'
import { checkFiles, getScriptInfos } from './lx/sourceManage'
import { configuration, console } from './shared/hostAPI'

const initConfigChange = () => {
  configuration.onConfigChanged(async (keys) => {
    try {
      await handleConfigChanged(keys)
    } catch (error) {
      console.error('handle config change failed:', error)
    }
  })
}

const init = () => {
  initCommands()
  initConfigChange()
  void getScriptInfos()
    .then(checkFiles)
    .catch((error) => {
      console.error(error)
    })
}

init()