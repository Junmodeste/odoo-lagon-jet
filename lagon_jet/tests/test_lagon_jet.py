from odoo.tests import HttpCase, tagged


@tagged('post_install', '-at_install')
class TestLagonJet(HttpCase):

    def test_action_and_menu(self):
        action = self.env.ref('lagon_jet.lagon_jet_action')
        self.assertEqual(action.tag, 'lagon_jet.race')
        self.assertEqual(action.path, 'lagon-jet')
        menu = self.env.ref('lagon_jet.lagon_jet_menu')
        self.assertEqual(menu.action, action)
        self.assertIn(self.env.ref('base.group_user'), menu.group_ids)

    def test_game_files_are_served(self):
        # Le jeu tourne dans une iframe : ses fichiers statiques doivent être accessibles.
        for path in ('index.html', 'race.js', 'scene.js', 'race.css'):
            response = self.url_open(f'/lagon_jet/static/game/{path}')
            self.assertEqual(response.status_code, 200, path)
        response = self.url_open('/lagon_jet/static/lib/three.module.js')
        self.assertEqual(response.status_code, 200)
