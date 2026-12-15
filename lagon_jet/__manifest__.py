{
    'name': 'Lagon Jet',
    'version': '19.0.1.3.0',
    'summary': 'Courses en jet-ski contre trois adversaires ou contre la montre',
    'category': 'Productivity',
    'author': 'Koffi Modeste Junior',
    'website': 'https://github.com/Junmodeste/odoo-lagon-jet',
    'license': 'LGPL-3',
    'depends': ['web'],
    'data': ['views/lagon_jet_menus.xml'],
    'assets': {
        'web.assets_backend': [
            'lagon_jet/static/src/lagon_jet.js',
            'lagon_jet/static/src/lagon_jet.xml',
        ],
    },
    'application': True,
}



