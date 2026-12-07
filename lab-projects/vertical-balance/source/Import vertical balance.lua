function sysCall_info()
    return {autoStart = false, menu = 'Importers\nImport vertical balance...'}
end

function sysCall_init()
    local sim = require('sim')
    local simUI = require('simUI')
    local simURDF = require('simURDF')

    local paths = simUI.fileDialog(
        simUI.filedialog_type.load, 'Import Verticle_balance.urdf', '', '',
        'URDF file', 'urdf', true
    )
    local path = paths and paths[1]
    if not path then return {cmd = 'cleanup'} end

    local configured, err = pcall(function()
        local baseAlias = 'base_link_respondable'
        assert(path:match('([^/]+)$') == 'Verticle_balance.urdf',
            'Choose Verticle_balance.urdf for this importer.')

        local existingHandles = {}
        for _, handle in ipairs(sim.getObjectsInTree(sim.handle_scene)) do
            assert(sim.getObjectAlias(handle) ~= baseAlias,
                'A balance rig already exists in this scene. Import into a new scene.')
            existingHandles[handle] = true
        end

        -- Create missing visuals, keep imported collision masks, and disable
        -- the stock importer's position control. Keep ground centering enabled.
        simURDF.import(path, 8 + 128 + 256)

        local imported = {}
        for _, handle in ipairs(sim.getObjectsInTree(sim.handle_scene)) do
            if not existingHandles[handle] then
                imported[sim.getObjectAlias(handle)] = handle
            end
        end

        local base = assert(imported[baseAlias], 'Imported stand was not found.')
        local slider = assert(imported.base_to_slider, 'Imported slider joint was not found.')
        local hinge = assert(imported.slider_to_link11, 'Imported hinge joint was not found.')

        sim.setObjectInt32Param(base, sim.shapeintparam_static, 1)
        sim.setObjectInt32Param(slider, sim.jointintparam_dynctrlmode, sim.jointdynctrl_velocity)
        sim.setJointTargetVelocity(slider, 0)
        sim.setObjectInt32Param(hinge, sim.jointintparam_dynctrlmode, sim.jointdynctrl_free)
        sim.addLog(sim.verbosity_scriptinfos, 'Imported balance rig with a static stand, velocity slider, and free hinge.')
    end)
    if not configured then sim.addLog(sim.verbosity_errors, tostring(err)) end

    return {cmd = 'cleanup'}
end
